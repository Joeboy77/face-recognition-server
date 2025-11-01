import axios from 'axios';
import FormData from 'form-data';

interface FaceDetectionResult {
  faceId: string;
  confidence: number;
}

interface FaceVerifyResult {
  isMatch: boolean;
  confidence: number;
  threshold: number;
}

export class FaceRecognitionService {
  private apiKey: string;
  private apiSecret: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env.FACE_API_KEY || '';
    this.apiSecret = process.env.FACE_API_SECRET || '';
    this.baseUrl = process.env.FACE_API_BASE_URL || 'https://api-us.faceplusplus.com';
  }

  async detectFace(imageBase64: string): Promise<FaceDetectionResult> {
    try {
      const cleanBase64 = imageBase64.includes(',') 
        ? imageBase64.split(',')[1] 
        : imageBase64;
      
      const formData = new FormData();
      formData.append('api_key', this.apiKey);
      formData.append('api_secret', this.apiSecret);
      formData.append('image_base64', cleanBase64);
      formData.append('return_landmark', '0');
      formData.append('return_attributes', '0');

      const response = await axios.post(
        `${this.baseUrl}/facepp/v3/detect`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
          },
        }
      );

      if (response.data.faces && response.data.faces.length > 0) {
        const face = response.data.faces[0];
        return {
          faceId: face.face_token,
          confidence: face.confidence || 100,
        };
      }

      throw new Error('No face detected in the image');
    } catch (error: any) {
      console.error('Face detection error:', error.response?.data || error.message);
      throw new Error(`Face detection failed: ${error.response?.data?.error_message || error.message}`);
    }
  }

  async verifyFace(faceId1: string, faceId2: string, threshold: number = 70.0): Promise<FaceVerifyResult> {
    try {
      const formData = new FormData();
      formData.append('api_key', this.apiKey);
      formData.append('api_secret', this.apiSecret);
      formData.append('face_token1', faceId1);
      formData.append('face_token2', faceId2);

      const response = await axios.post(
        `${this.baseUrl}/facepp/v3/compare`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
          },
        }
      );

      const confidence = response.data.confidence || 0;
      const isMatch = confidence >= threshold;

      return {
        isMatch,
        confidence,
        threshold,
      };
    } catch (error: any) {
      console.error('Face verification error:', error.response?.data || error.message);
      throw new Error(`Face verification failed: ${error.response?.data?.error_message || error.message}`);
    }
  }

  /*
  async detectFaceAzure(imageBase64: string): Promise<FaceDetectionResult> {
    const azureKey = process.env.AZURE_FACE_API_KEY;
    const azureEndpoint = process.env.AZURE_FACE_API_ENDPOINT;

    if (!azureKey || !azureEndpoint) {
      throw new Error('Azure Face API credentials not configured');
    }

    const imageBuffer = Buffer.from(imageBase64, 'base64');

    const response = await axios.post(
      `${azureEndpoint}/face/v1.0/detect?returnFaceId=true&returnFaceAttributes=`,
      imageBuffer,
      {
        headers: {
          'Ocp-Apim-Subscription-Key': azureKey,
          'Content-Type': 'application/octet-stream',
        },
      }
    );

    if (response.data && response.data.length > 0) {
      return {
        faceId: response.data[0].faceId,
        confidence: 100,
      };
    }

    throw new Error('No face detected in the image');
  }

  async verifyFaceAzure(faceId1: string, faceId2: string, threshold: number = 0.7): Promise<FaceVerifyResult> {
    const azureKey = process.env.AZURE_FACE_API_KEY;
    const azureEndpoint = process.env.AZURE_FACE_API_ENDPOINT;

    if (!azureKey || !azureEndpoint) {
      throw new Error('Azure Face API credentials not configured');
    }

    const response = await axios.post(
      `${azureEndpoint}/face/v1.0/verify`,
      {
        faceId1,
        faceId2,
      },
      {
        headers: {
          'Ocp-Apim-Subscription-Key': azureKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const confidence = response.data.confidence || 0;
    const isMatch = response.data.isIdentical && confidence >= threshold;

    return {
      isMatch,
      confidence: confidence * 100,
      threshold: threshold * 100,
    };
  }
  */

}

export const faceRecognitionService = new FaceRecognitionService();

