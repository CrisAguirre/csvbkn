const express = require('express');
const router = express.Router();
const FactoryQuestionnaire = require('../models/FactoryQuestionnaire');
const { authMiddleware } = require('../middleware/auth');

// Solo el admin de gerencia usa este módulo. Los demás reciben 403.
function requireGerenciaAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ success: false, message: 'Solo el administrador de gerencia puede usar el cuestionario de fábrica.' });
}

router.use(authMiddleware);
router.use(requireGerenciaAdmin);

// GET /api/factory-questionnaire - Listar respuestas (admin)
router.get('/', async (req, res) => {
  try {
    const list = await FactoryQuestionnaire.find().sort({ updatedAt: -1 });
    res.json({ success: true, data: list });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/factory-questionnaire/:email - Una respuesta (admin)
router.get('/:email', async (req, res) => {
  try {
    const doc = await FactoryQuestionnaire.findOne({ email: String(req.params.email).toLowerCase().trim() });
    if (!doc) return res.status(404).json({ success: false, message: 'Sin respuestas para este usuario.' });
    res.json({ success: true, data: doc });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/factory-questionnaire - Guardar/actualizar respuestas (admin)
router.post('/', async (req, res) => {
  try {
    const email = String(req.body.email || req.user.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ success: false, message: 'Email requerido.' });

    const data = {
      email,
      name: req.body.name || req.user.email || '',
      role: req.body.role || req.user.role || '',
      answers: req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {},
      sections: req.body.sections && typeof req.body.sections === 'object' ? req.body.sections : {},
      completed: !!req.body.completed,
      completedAt: req.body.completed ? new Date() : null
    };

    const existing = await FactoryQuestionnaire.findOne({ email });
    let saved;
    if (existing) {
      existing.set(data);
      existing.markModified('answers');
      existing.markModified('sections');
      saved = await existing.save();
    } else {
      saved = await FactoryQuestionnaire.create(data);
    }
    res.json({ success: true, data: saved, message: 'Cuestionario guardado.' });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// DELETE /api/factory-questionnaire/:email - Eliminar una respuesta (admin)
router.delete('/:email', async (req, res) => {
  try {
    const doc = await FactoryQuestionnaire.findOneAndDelete({ email: String(req.params.email).toLowerCase().trim() });
    if (!doc) return res.status(404).json({ success: false, message: 'No existe.' });
    res.json({ success: true, message: 'Respuesta eliminada.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
