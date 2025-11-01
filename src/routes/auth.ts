import express, { Request, Response } from 'express';
import multer from 'multer';
import { pool } from '../index';
import { faceRecognitionService } from '../services/faceRecognition';

const router = express.Router();

const upload = multer();

const VERIFICATION_THRESHOLD = 70.0;

router.post('/register', upload.none(), async (req: Request, res: Response) => {
  try {
    const { faceImage, name, email, phone, notes } = req.body;

    if (!faceImage) {
      return res.status(400).json({ error: 'Face image is required' });
    }

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const faceDetection = await faceRecognitionService.detectFace(faceImage);

    const userResult = await pool.query(
      `INSERT INTO users (name, email, phone, notes) 
       VALUES ($1, $2, $3, $4) 
       RETURNING id, name, email, phone, notes, created_at`,
      [name, email || null, phone || null, notes || null]
    );

    const user = userResult.rows[0];

    await pool.query(
      `INSERT INTO face_embeddings (user_id, face_id, embedding, confidence) 
       VALUES ($1, $2, $3, $4)`,
      [user.id, faceDetection.faceId, JSON.stringify({ face_token: faceDetection.faceId }), faceDetection.confidence]
    );

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        notes: user.notes,
      },
      faceRegistered: true,
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to register user',
      details: error.message 
    });
  }
});

router.post('/verify', upload.none(), async (req: Request, res: Response) => {
  try {
    const { faceImage } = req.body;

    if (!faceImage) {
      return res.status(400).json({ error: 'Face image is required' });
    }

    const detectedFace = await faceRecognitionService.detectFace(faceImage);

    const facesResult = await pool.query(
      `SELECT fe.face_id, fe.user_id, u.id, u.name, u.email, u.phone, u.notes
       FROM face_embeddings fe
       JOIN users u ON fe.user_id = u.id`
    );

    if (facesResult.rows.length === 0) {
      return res.status(404).json({ error: 'No registered users found' });
    }

    let bestMatch: any = null;
    let bestConfidence = 0;

    for (const registeredFace of facesResult.rows) {
      try {
        const verification = await faceRecognitionService.verifyFace(
          detectedFace.faceId,
          registeredFace.face_id,
          VERIFICATION_THRESHOLD
        );

        if (verification.isMatch && verification.confidence > bestConfidence) {
          bestConfidence = verification.confidence;
          bestMatch = {
            user: {
              id: registeredFace.user_id,
              name: registeredFace.name,
              email: registeredFace.email,
              phone: registeredFace.phone,
              notes: registeredFace.notes,
            },
            confidence: verification.confidence,
            threshold: verification.threshold,
          };
        }
      } catch (verifyError) {
        console.warn(`Verification failed for face ${registeredFace.face_id}:`, verifyError);
        continue;
      }
    }

    if (bestMatch) {
      res.json({
        success: true,
        message: 'Face verified successfully',
        ...bestMatch,
      });
    } else {
      res.status(401).json({
        success: false,
        error: 'Face not recognized',
        message: 'The provided face does not match any registered user',
      });
    }
  } catch (error: any) {
    console.error('Verification error:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to verify face',
      details: error.message 
    });
  }
});

export default router;

