const isValidImageSignature = (buffer) => {
  if (!buffer || buffer.length < 12) return false;

  const isPng = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isGif = buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a';
  const isWebp = buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  return isPng || isJpeg || isGif || isWebp;
};

const fsPromises = require('fs').promises;

const validateFile = async (req, res, next) => {
  if (!req.file) {
    return next(); // If no file is uploaded, just continue
  }

  try {
    const fileBuffer = req.file.buffer || await fsPromises.readFile(req.file.path);
    if (!isValidImageSignature(fileBuffer)) {
      return res.status(400).json({ success: false, message: 'Invalid file signature. Authentic images only!' });
    }
  } catch (error) {
    return res.status(400).json({ success: false, message: 'Unable to validate uploaded file' });
  }

  next();
};

module.exports = validateFile;
