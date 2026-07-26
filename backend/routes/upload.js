const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, authorize } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 15, // limit each IP to 15 uploads per hour
  message: { success: false, message: 'Too many files uploaded. Please try again after an hour to prevent disk exhaustion.' }
});

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: function (req, file, cb) {
    const filetypes = /jpg|jpeg|png|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Images only!'));
    }
  }
});

const validateFile = require('../middleware/validateFile');

router.post('/', protect, authorize('owner', 'manager', 'staff', 'superadmin'), uploadLimiter, upload.single('image'), validateFile, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No image uploaded' });
  }

  const filename = `img-${Date.now()}${path.extname(req.file.originalname)}`;
  const dir = path.join(__dirname, '../uploads/images');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  const filepath = path.join(dir, filename);
  fs.writeFileSync(filepath, req.file.buffer);

  const imageUrl = `/uploads/images/${filename}`;
  res.json({ success: true, url: imageUrl });
});

module.exports = router;
