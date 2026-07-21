const axios = require('axios');
const logger = require('../utils/logger');

/**
 * AI Service — Étape 7
 * Un seul appel Gemini par audit (règle absolue du plan), prompt JSON structuré
 * en 3 sections : recommandations vulgarisées, évaluation du contenu, jugement
 * visuel du design (2 screenshots en entrée multimodale).
 * Repli à 2 niveaux : Gemini → OpenRouter (:free) → base statique (dans recommendation.service.js).
 */
class AIService {
  constructor() {
    this.geminiKey = process.env.GEMINI_API_KEY;
    this.geminiModel = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    this.openrouterKey = process.env.OPENROUTER_API_KEY;
  }

  /**
   * Point d'entrée principal : construit le prompt unifié (issues + contenu +
   * screenshots), tente Gemini puis OpenRouter. Ne lève jamais : renvoie null
   * si les deux échouent, laissant l'appelant décider du repli statique.
   *
   * @param {Array} issues - issues détectées par les analyzers (code, severity, title/message)
   * @param {Object} [options]
   * @param {string} [options.siteUrl] - URL du site audité (contexte)
   * @param {string} [options.contentText] - extrait de contenu textuel du site (pour le score Content)
   * @param {{desktop?: string, mobile?: string}} [options.screenshots] - captures en base64 (sans préfixe data:)
   * @returns {Promise<{recommendations: Array, contentScore: number, contentAnalysis: string,
   *                     designScore: number, designAnalysis: string, source: 'gemini'|'openrouter'}|null>}
   */
  async generateInsights(issues, options = {}) {
    try {
      logger.info('Attempting Gemini API call');
      return await this._callGemini(issues, options);
    } catch (error) {
      logger.warn('Gemini failed, trying OpenRouter', { error: error.message });
      try {
        return await this._callOpenRouter(issues, options);
      } catch (error2) {
        logger.warn('OpenRouter failed too — caller should use static fallback', { error: error2.message });
        return null;
      }
    }
  }

  /**
   * Compatibilité : ancienne signature utilisée ailleurs (auditData = { issues, ... }).
   */
  async generateAIInsights(auditData) {
    const result = await this.generateInsights(auditData.issues || [], {
      siteUrl: auditData.url,
      contentText: auditData.contentText,
      screenshots: auditData.screenshots,
    });
    return result || this._staticFallback(auditData);
  }

  /**
   * Utilisé par recommendation.service.js : ne renvoie que le tableau de
   * recommandations, au format attendu (code, title, explanation, how_to_fix, priority).
   * @returns {Promise<Array|null>} null si Gemini et OpenRouter ont échoué
   */
  async generateRecommendations(issues, siteUrl = null) {
    const result = await this.generateInsights(issues, { siteUrl });
    return result ? result.recommendations : null;
  }

  _buildPrompt(issues, { siteUrl, contentText }) {
    const issuesText = (issues || [])
      .map((i) => `- [${i.severity}] ${i.code}: ${i.title || i.message || ''}`)
      .join('\n');

    return `Tu es un expert en audit de sites web. Analyse cet audit et réponds UNIQUEMENT en JSON valide, en français.

SITE : ${siteUrl || 'non fourni'}

ISSUES DÉTECTÉES :
${issuesText || '(aucune issue)'}

${contentText ? `EXTRAIT DE CONTENU DU SITE (pour évaluation rédactionnelle) :\n${contentText.slice(0, 3000)}\n` : ''}
Si des captures d'écran du site sont fournies en pièces jointes (desktop et mobile), évalue aussi leur design visuel (hiérarchie visuelle, espacement, modernité, cohérence).

RÉPONDS AVEC CE JSON EXACT :
{
  "recommendations": [
    {"code": "CODE_ISSUE", "title": "Titre court", "explanation": "Pourquoi c'est important, en langage simple", "how_to_fix": "Comment corriger concrètement", "priority": 1}
  ],
  "contentScore": 75,
  "contentAnalysis": "3 conseils sur la clarté, le ton, la pertinence du contenu",
  "designScore": 82,
  "designAnalysis": "3 conseils sur la hiérarchie visuelle, l'espacement, la modernité, la cohérence"
}
priority est un entier 1 (urgent) à 4 (mineur). Si aucune capture n'est fournie, base designScore/designAnalysis uniquement sur les issues de catégorie design.`;
  }

  /**
   * Appel Gemini via le SDK @google/genai (SDK actuel — remplace l'ancien
   * @google/generative-ai déprécié). Entrée multimodale : texte + 2 screenshots
   * en inlineData base64, conformément au plan (design vision).
   */
  async _callGemini(issues, options) {
    if (!this.geminiKey) throw new Error('GEMINI_API_KEY non configurée');

    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey: this.geminiKey });

    const parts = [{ text: this._buildPrompt(issues, options) }];

    const { screenshots } = options;
    if (screenshots?.desktop) {
      parts.push({ inlineData: { mimeType: 'image/png', data: screenshots.desktop } });
    }
    if (screenshots?.mobile) {
      parts.push({ inlineData: { mimeType: 'image/png', data: screenshots.mobile } });
    }

    const response = await ai.models.generateContent({
      model: this.geminiModel,
      contents: [{ role: 'user', parts }],
    });

    const text = response.text;
    if (!text) throw new Error('Réponse Gemini vide');

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Réponse Gemini non-JSON');

    const result = JSON.parse(jsonMatch[0]);
    return { ...result, source: 'gemini' };
  }

  /**
   * Repli n°2 : OpenRouter, modèle :free, format OpenAI-compatible.
   * Pas d'entrée multimodale ici (les modèles :free gratuits ne la supportent
   * pas de façon fiable) : le design est alors évalué sur les issues seules.
   */
  async _callOpenRouter(issues, options) {
    if (!this.openrouterKey) throw new Error('OPENROUTER_API_KEY non configurée');

    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'openai/gpt-3.5-turbo:free',
        messages: [{ role: 'user', content: this._buildPrompt(issues, options) }],
      },
      {
        headers: {
          Authorization: `Bearer ${this.openrouterKey}`,
          'HTTP-Referer': 'https://webaudit.local',
        },
        timeout: 10000,
      }
    );

    const content = response.data.choices[0].message.content;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Réponse OpenRouter non-JSON');

    return { ...JSON.parse(jsonMatch[0]), source: 'openrouter' };
  }

  /**
   * Repli final (statique) — conservé pour generateAIInsights, mais le
   * chemin recommandé (recommendation.service.js) utilise sa propre base
   * JSON via generateRecommendations() qui renvoie null en cas d'échec.
   */
  _staticFallback(auditData) {
    return {
      recommendations: (auditData.issues || []).slice(0, 5).map((issue) => ({
        code: issue.code,
        title: issue.title || issue.message || issue.code,
        explanation: 'Voir le détail de l\'issue.',
        how_to_fix: 'Suivre les bonnes pratiques associées à ce code.',
        priority: issue.severity === 'critical' ? 1 : 2,
      })),
      contentScore: 70,
      contentAnalysis: 'Analyse statique (IA indisponible).',
      designScore: 65,
      designAnalysis: 'Voir les issues du design analyzer.',
      source: 'static',
    };
  }
}

module.exports = new AIService();