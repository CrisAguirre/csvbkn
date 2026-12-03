const mongoose = require('mongoose');

/**
 * Respuestas del cuestionario de fábrica (etapas 6 y 7 del módulo Proyectos).
 * Solo lo usa el admin de gerencia para levantar el requerimiento de fábrica.
 * `answers` es un objeto libre: { "<questionId>": valor o array }.
 */
const factoryQuestionnaireSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, default: '' },
  role: { type: String, default: '' },
  answers: { type: mongoose.Schema.Types.Mixed, default: {} },
  sections: { type: mongoose.Schema.Types.Mixed, default: {} },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('FactoryQuestionnaire', factoryQuestionnaireSchema);
