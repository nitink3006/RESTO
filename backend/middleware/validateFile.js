const FileType = require('file-type');
const fsPromises = require('fs').promises;

const validateFile = async (req, res, next) => {
  if (!req.file) {
    return next(); // If no file is uploaded, just continue
  }

  try {
    const type = await FileType.fromBuffer(req.file.buffer);

    if (!type || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type.mime)) {
      return res.status(400).json({ success: false, message: 'Invalid file signature. Authentic images only!' });
    }

    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: 'File validation failed' });
  }
};

module.exports = validateFile;
