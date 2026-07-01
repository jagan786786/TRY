require('dotenv').config();
const express = require('express');
const multer = require('multer');
const archiver = require('archiver');
const { nanoid } = require('nanoid');
const cloudinary = require('cloudinary').v2;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const upload = multer({ storage: multer.memoryStorage() });

app.use(express.static(path.join(__dirname, 'public')));

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error('Missing Cloudinary credentials. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
});

app.post('/upload', upload.array('files'), async (req, res) => {
  const files = req.files;
  try {
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const relPaths = [].concat(req.body.paths || []);
    const id = nanoid(10);
    const folderName = (relPaths[0] || files[0].originalname).split('/')[0] || 'download';

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { resource_type: 'raw', public_id: `transfers/${id}/${folderName}` },
        (error, res) => (error ? reject(error) : resolve(res))
      );

      const archive = archiver('zip', { zlib: { level: 9 } });
      archive.on('error', reject);
      archive.pipe(uploadStream);
      files.forEach((file, i) => {
        const entryName = relPaths[i] || file.originalname;
        archive.append(file.buffer, { name: entryName });
      });
      archive.finalize();
    });

    res.json({ url: result.secure_url, id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Folder transfer app running: http://localhost:${PORT}`);
});
