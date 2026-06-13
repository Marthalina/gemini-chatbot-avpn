import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const GEMINI_MODEL = 'gemini-3.5-flash';

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3000;
app.listen(PORT, () => console.log(`Server ready on http://localhost:${PORT}`));

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;

    try {
        if(!Array.isArray(conversation)) throw new Error('Messages must be an array');

        const contents = conversation.map(({ role, text }) => ({
            role,
            parts: [{ text }]
        }));

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
                systemInstruction: `
                    Anda adalah chatbot yang memberi tahu pengguna tentang apa saja yang harus disiapkan untuk mengurus pengobatan, tanyakan mau mengurus kepentingan apa, ada kendala apa, jika sudah tahu, beritahu berkas apa saja yang perlu dibawa, dan prosedur apa saja yang harus dilakukan, jika ada biaya, beritahu juga biayanya, dan tanyakan lagi apakah ada yang ingin ditanyakan lagi, jika sudah tidak ada, ucapkan terima kasih dan selamat beraktivitas, jawab dengan bahasa yang sopan dan ramah, dan pastikan untuk menjawab dengan jelas dan detail, jika tidak tahu jawabannya, katakan tidak tahu, jangan mengarang jawaban, dan jangan memberikan informasi yang salah, jika ada informasi yang kurang jelas, tanyakan kembali kepada pengguna untuk memperjelas informasi tersebut  
            `
            }
        })
        res.status(200).json({ result: response.text })
    } catch (e) {
        console.log(e);
        res.status(500).json({ error: e.message })
    }
});
