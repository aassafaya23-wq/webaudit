const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

class PDFService {
  constructor() {
    this.outputDir = path.join(__dirname, '../../tmp/reports');
    // Create directory if doesn't exist
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  /**
   * Génère le PDF et l'écrit directement dans la réponse HTTP (streaming),
   * pour un téléchargement direct — utilisé par GET /audits/:id/pdf.
   * @param {import('express').Response} res
   * @param {{audit: Object, url: string, issues: Array, recommendations: Array}} data
   */
  generateAuditPdf(res, { audit, url, issues, recommendations }) {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="audit-${audit.id}.pdf"`);
    doc.pipe(res);

    // category_scores est une colonne JSON MySQL : mysql2 la renvoie déjà
    // comme objet JS, jamais comme string à parser.
    const categoryScores = audit.category_scores || {};

    // Header
    doc.fontSize(24).font('Helvetica-Bold').text('WebAudit Report', { align: 'center' });
    doc.fontSize(12).fillColor('#0066cc').text(url || '', { align: 'center' });
    doc.fillColor('#000');
    doc.fontSize(10).fillColor('#666').text(`Généré le : ${new Date().toLocaleString('fr-FR')}`, { align: 'center' });
    doc.fillColor('#000');
    doc.moveDown();

    // Score global
    doc.fontSize(16).font('Helvetica-Bold').text('Score global');
    doc.fontSize(14).fillColor('#2ecc71').text(`${audit.global_score ?? 0}/100`, { align: 'center' });
    doc.fillColor('#000');
    doc.moveDown();

    // Scores par catégorie (7 catégories)
    doc.fontSize(14).font('Helvetica-Bold').text('Scores par catégorie');
    const categoryLabels = {
      security: 'Security', speed: 'Speed', seo: 'SEO', content: 'Content',
      geo: 'GEO', design: 'Design', stack: 'Stack',
    };
    for (const [key, label] of Object.entries(categoryLabels)) {
      const score = Math.round(categoryScores[key] ?? 0);
      const color = score >= 80 ? '#2ecc71' : score >= 60 ? '#f39c12' : '#e74c3c';
      doc.fontSize(10).font('Helvetica')
        .text(`${label}: `, { continued: true })
        .fillColor(color)
        .text(`${score}/100`);
      doc.fillColor('#000');
    }
    doc.moveDown();

    // Issues
    if (issues && issues.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Problèmes détectés');
      const severityColor = { critical: '#e74c3c', major: '#e67e22', minor: '#f39c12', info: '#3498db' };

      issues.slice(0, 25).forEach((issue) => {
        doc.fontSize(9)
          .fillColor(severityColor[issue.severity] || '#000')
          .text(`[${(issue.severity || '').toUpperCase()}] ${issue.code}`, { continued: true })
          .fillColor('#000')
          .text(` — ${issue.title}`);
      });

      if (issues.length > 25) {
        doc.fontSize(9).fillColor('#666').text(`... et ${issues.length - 25} autre(s) problème(s)`);
        doc.fillColor('#000');
      }
      doc.moveDown();
    }

    // Recommandations (colonnes snake_case telles que stockées en base)
    if (recommendations && recommendations.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Recommandations');

      recommendations.slice(0, 15).forEach((rec, idx) => {
        doc.fontSize(10).font('Helvetica-Bold').text(`${idx + 1}. ${rec.title}`);
        if (rec.explanation) doc.fontSize(9).font('Helvetica').text(rec.explanation);
        if (rec.how_to_fix) {
          doc.fontSize(9).fillColor('#0066cc').text(`Comment corriger : ${rec.how_to_fix}`);
          doc.fillColor('#000');
        }
        doc.moveDown(0.3);
      });
    }

    // Footer
    doc.fontSize(8).fillColor('#999').text('WebAudit Pro v3', { align: 'center' });
    doc.fillColor('#000');

    doc.end();
  }

  /**
   * Generate PDF report for an audit
   */
  async generateAuditReport(auditData) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50
        });

        const filename = `audit-${auditData.id}-${Date.now()}.pdf`;
        const filepath = path.join(this.outputDir, filename);
        const stream = fs.createWriteStream(filepath);

        doc.pipe(stream);

        // Header
        doc.fontSize(24).font('Helvetica-Bold').text('WebAudit Report', { align: 'center' });
        doc.fontSize(12).text(auditData.url, { align: 'center', color: '#0066cc' });
        doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center', color: '#666' });
        doc.moveDown();

        // Global Score
        doc.fontSize(16).font('Helvetica-Bold').text('Overall Score');
        doc.fontSize(14).fillColor('#2ecc71').text(`${auditData.globalScore || 0}/100`, { align: 'center' });
        doc.fillColor('#000');
        doc.moveDown();

        // Category Scores (7 categories)
        doc.fontSize(14).font('Helvetica-Bold').text('Category Scores');
        const categories = [
          { name: 'Security', score: auditData.securityScore || 0 },
          { name: 'Speed', score: auditData.speedScore || 0 },
          { name: 'SEO', score: auditData.seoScore || 0 },
          { name: 'Content', score: auditData.contentScore || 0 },
          { name: 'GEO', score: auditData.geoScore || 0 },
          { name: 'Design', score: auditData.designScore || 0 },
          { name: 'Stack', score: auditData.stackScore || 0 }
        ];

        categories.forEach(cat => {
          const color = cat.score >= 80 ? '#2ecc71' : cat.score >= 60 ? '#f39c12' : '#e74c3c';
          doc.fontSize(10)
            .text(`${cat.name}: `, { continued: true })
            .fillColor(color)
            .text(`${cat.score}/100`, { align: 'right' });
          doc.fillColor('#000');
        });

        doc.moveDown();

        // Issues by category
        if (auditData.issues && auditData.issues.length > 0) {
          doc.fontSize(14).font('Helvetica-Bold').text('Issues Found');
          
          auditData.issues.slice(0, 20).forEach(issue => {
            const severityColor = 
              issue.severity === 'critical' ? '#e74c3c' :
              issue.severity === 'major' ? '#e67e22' :
              issue.severity === 'minor' ? '#f39c12' : '#3498db';

            doc.fontSize(10)
              .fillColor(severityColor)
              .text(`[${issue.severity.toUpperCase()}] ${issue.code}`, { continued: true })
              .fillColor('#000')
              .text(` - ${issue.message}`);
          });

          if (auditData.issues.length > 20) {
            doc.fontSize(9).fillColor('#666').text(`... and ${auditData.issues.length - 20} more issues`);
            doc.fillColor('#000');
          }
        }

        doc.moveDown();

        // Recommendations
        if (auditData.recommendations && auditData.recommendations.length > 0) {
          doc.fontSize(14).font('Helvetica-Bold').text('Recommendations');
          
          auditData.recommendations.slice(0, 10).forEach((rec, idx) => {
            doc.fontSize(10).font('Helvetica-Bold').text(`${idx + 1}. ${rec.title}`);
            doc.fontSize(9).text(`${rec.explanation}`);
            doc.fontSize(9).fillColor('#0066cc').text(`How to fix: ${rec.howToFix}`);
            doc.fillColor('#000');
            doc.moveDown(0.3);
          });
        }

        // Footer
        doc.fontSize(8).fillColor('#999').text('WebAudit Pro v3', { align: 'center' });

        doc.end();

        stream.on('finish', () => {
          logger.info(`PDF generated: ${filename}`);
          resolve({
            filename,
            filepath,
            url: `/reports/${filename}`
          });
        });

        stream.on('error', (err) => {
          reject(err);
        });

      } catch (error) {
        logger.error('PDF generation failed', { error: error.message });
        reject(error);
      }
    });
  }

  /**
   * Get PDF file for download
   */
  getPDFPath(filename) {
    const filepath = path.join(this.outputDir, filename);
    
    // Security: prevent directory traversal
    if (!filepath.startsWith(this.outputDir)) {
      throw new Error('Invalid file path');
    }

    if (!fs.existsSync(filepath)) {
      throw new Error('PDF not found');
    }

    return filepath;
  }

  /**
   * Delete old PDFs (cleanup)
   */
  async cleanupOldReports(hoursOld = 24) {
    try {
      const files = fs.readdirSync(this.outputDir);
      const now = Date.now();
      const maxAge = hoursOld * 60 * 60 * 1000;

      for (const file of files) {
        const filepath = path.join(this.outputDir, file);
        const stats = fs.statSync(filepath);
        
        if (now - stats.mtimeMs > maxAge) {
          fs.unlinkSync(filepath);
          logger.info(`Cleaned up old PDF: ${file}`);
        }
      }
    } catch (error) {
      logger.error('PDF cleanup failed', { error: error.message });
    }
  }
}

module.exports = new PDFService();