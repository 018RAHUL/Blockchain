
const express = require('express');
const multer = require('multer');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024 // 20 MB
  },
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/zip',
      'application/x-zip-compressed',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error('Unsupported file type. Upload PDF, image, ZIP, TXT or DOC/DOCX.')
      );
    }

    callback(null, true);
  }
});

router.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    next();
  });
}, async (req, res) => {
  try {
    const jwt = process.env.PINATA_JWT;

    if (!jwt) {
      return res.status(500).json({
        success: false,
        message: 'Pinata credentials are not configured.'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a file to upload.'
      });
    }

    const formData = new FormData();

    const fileBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype
    });

    formData.append('file', fileBlob, req.file.originalname);
    formData.append('network', 'public');

    const pinataResponse = await fetch(
      'https://uploads.pinata.cloud/v3/files',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${jwt}`
        },
        body: formData
      }
    );

    const result = await pinataResponse.json();

    if (!pinataResponse.ok) {
      console.error('PINATA ERROR:', result);

      return res.status(pinataResponse.status).json({
        success: false,
        message: result.error || 'Pinata upload failed.'
      });
    }

    const cid = result.data?.cid;

    if (!cid) {
      throw new Error('Pinata did not return a CID.');
    }

    const gatewayUrl =
      `https://gateway.pinata.cloud/ipfs/${cid}`;

    return res.status(200).json({
      success: true,
      message: 'File uploaded to IPFS successfully.',
      file: {
        name: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype,
        cid,
        gatewayUrl
      }
    });

  } catch (error) {
    console.error('IPFS UPLOAD ERROR:', error);

    return res.status(500).json({
      success: false,
      message: error.message || 'Unable to upload file to IPFS.'
    });
  }
});

module.exports = router;
