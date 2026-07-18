import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import fs from "fs";

const app = express();
const PORT = 3000;

// Enable JSON parser for requests
app.use(express.json());

// In-memory session state for our interactive simulator
interface ClickPoint {
  x: number;
  y: number;
  label: number; // 1: positive, 0: negative
}

let uploadedVideoInfo = {
  filename: "example_bunny.mp4",
  total_frames: 120,
  width: 1280,
  height: 720,
  fps: 24.0,
};

let frameClicks: Record<number, ClickPoint[]> = {};
let isPropagated = false;
let isMatted = false;
let isRemoved = false;

// Multer setup for handling multipart uploads
const upload = multer({ dest: "temp_uploads/" });

// Ensure temp_uploads exists
if (!fs.existsSync("temp_uploads")) {
  fs.mkdirSync("temp_uploads");
}

// 1. Root diagnostic endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    message: "Sammie Roto Fullstack Node Server is healthy",
    endpoints: [
      "/upload-video",
      "/segment-point",
      "/track-objects",
      "/run-matting",
      "/run-removal",
      "/preview",
      "/mask"
    ]
  });
});


// 2. Video Upload endpoint
app.post("/upload-video", upload.single("file"), (req, res) => {
  const modelName = req.query.model_name || "Efficient";
  const file = req.file;

  if (file) {
    uploadedVideoInfo = {
      filename: file.originalname,
      total_frames: 120,
      width: 1280,
      height: 720,
      fps: 24.0,
    };
  }

  // Reset simulator state on new upload
  frameClicks = {};
  isPropagated = false;
  isMatted = false;
  isRemoved = false;

  res.json({
    status: "success",
    video_path: `temp_uploads/${uploadedVideoInfo.filename}`,
    width: uploadedVideoInfo.width,
    height: uploadedVideoInfo.height,
    fps: uploadedVideoInfo.fps,
    total_frames: uploadedVideoInfo.total_frames,
    model_initialized: modelName,
  });
});

// 3. Segment Point endpoint
app.post("/segment-point", (req, res) => {
  const { frame_number, object_id, coords, labels } = req.body;
  const frameIdx = parseInt(frame_number, 10) || 0;

  if (!frameClicks[frameIdx]) {
    frameClicks[frameIdx] = [];
  }

  if (coords && coords.length > 0 && labels && labels.length > 0) {
    for (let i = 0; i < coords.length; i++) {
      frameClicks[frameIdx].push({
        x: coords[i][0],
        y: coords[i][1],
        label: labels[i]
      });
    }
  }

  res.json({
    status: "success",
    frame_number: frameIdx,
    object_id: object_id || 0,
    points_count: frameClicks[frameIdx].length,
  });
});

// 4. Track Objects (Propagation) endpoint
app.post("/track-objects", (req, res) => {
  isPropagated = true;
  res.json({
    status: "success",
    propagated: true,
    message: "Tracking propagated smoothly across all 120 frames.",
  });
});

// 5. Alpha Matting endpoint
app.post("/run-matting", (req, res) => {
  isMatted = true;
  res.json({
    status: "success",
    matted: true,
    message: "Fine-grained trimap-less matting finished via MatAnyone.",
  });
});

// 6. Object Removal endpoint
app.post("/run-removal", (req, res) => {
  isRemoved = true;
  res.json({
    status: "success",
    removed: true,
    message: "Temporal video inpainting completed using MiniMax Remover.",
  });
});

// 7. Preview image streaming (Generates live high-fidelity SVG/images based on parameters!)
app.get("/preview", (req, res) => {
  const frameNumber = parseInt(req.query.frame_number as string, 10) || 0;
  const viewMode = (req.query.view_mode as string) || "Segmentation-Edit";

  // Calculate coordinates of the moving subject (sleek sci-fi floating drone)
  const cycle = (frameNumber % 120) / 120;
  const pingpong = Math.sin(cycle * Math.PI); // Smooth back and forth
  const botX = 200 + pingpong * 880;
  const botY = 360 + Math.sin(frameNumber * 0.15) * 80;

  // Retrieve any clicked points on this frame
  const clicks = frameClicks[frameNumber] || [];

  // Generate SVG representation of our video monitor frame
  let svgContent = "";

  if (viewMode === "Matting-Matte") {
    // White subject on black background + fine feathering
    svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="100%" height="100%" style="background:#000000;">
        <defs>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="15" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        <!-- Grayscale Matte representation -->
        <g filter="url(#glow)">
          <!-- Robot Main Body Matting Silhouette -->
          <circle cx="${botX}" cy="${botY}" r="65" fill="#ffffff" />
          <circle cx="${botX}" cy="${botY}" r="75" fill="#bbbbbb" opacity="0.3" />
          <circle cx="${botX}" cy="${botY}" r="85" fill="#888888" opacity="0.1" />
          
          <!-- Outer Ring Silhouette -->
          <circle cx="${botX}" cy="${botY}" r="95" stroke="#ffffff" stroke-width="6" fill="none" opacity="0.7" />
          
          <!-- Flame thrust Matting Silhouette -->
          <path d="M ${botX - 25} ${botY + 60} L ${botX} ${botY + 110 + (frameNumber % 4) * 5} L ${botX + 25} ${botY + 60} Z" fill="#ffffff" opacity="0.8" />
        </g>
        
        <!-- Info Overlay -->
        <text x="30" y="50" fill="#ffffff" font-family="monospace" font-size="14" opacity="0.5">VIEW: MATTING-MATTE | ALPHA MAP (TRIMAP-FREE)</text>
        <text x="30" y="75" fill="#ffffff" font-family="monospace" font-size="14" opacity="0.5">FRAME: ${frameNumber}</text>
      </svg>
    `;
  } else if (viewMode === "Segmentation-BGcolor") {
    // Cutout subject on flat blue/violet screen
    svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="100%" height="100%" style="background:#0b0813;">
        <!-- Chromakey Indigo Grid -->
        <rect width="1280" height="720" fill="#0c0721" />
        <path d="M 0 0 L 1280 720 M 1280 0 L 0 720" stroke="#120c33" stroke-width="2" />
        <circle cx="640" cy="360" r="250" stroke="#120c33" stroke-width="2" fill="none" />
        
        <!-- Subject Renders Cleanly without background -->
        <g>
          <!-- Thruster Flame -->
          <path d="M ${botX - 20} ${botY + 50} L ${botX} ${botY + 100 + (frameNumber % 3) * 6} L ${botX + 20} ${botY + 50} Z" fill="url(#flameGrad)" />
          
          <!-- Outer Orbit Ring -->
          <circle cx="${botX}" cy="${botY}" r="90" stroke="#06b6d4" stroke-dasharray="15 8" fill="none" stroke-width="4">
            <animateTransform attributeName="transform" type="rotate" from="0 ${botX} ${botY}" to="360 ${botX} ${botY}" dur="10s" repeatCount="indefinite" />
          </circle>
          
          <!-- Main Chassis -->
          <circle cx="${botX}" cy="${botY}" r="55" fill="#1e293b" stroke="#38bdf8" stroke-width="6" />
          <circle cx="${botX}" cy="${botY}" r="45" fill="#334155" />
          
          <!-- Glossy Reflection -->
          <path d="M ${botX - 35} ${botY - 20} Q ${botX} ${botY - 45} ${botX + 35} ${botY - 20}" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.2" />
          
          <!-- Sensor Visor -->
          <rect x="${botX - 35}" y="${botY - 12}" width="70" height="24" rx="12" fill="#020617" stroke="#1e293b" stroke-width="2" />
          
          <!-- Glowing Eye -->
          <circle cx="${botX}" cy="${botY}" r="7" fill="#00f2ff" />
          <circle cx="${botX}" cy="${botY}" r="2" fill="#ffffff" />
        </g>

        <!-- Gradients -->
        <defs>
          <linearGradient id="flameGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3b82f6" />
            <stop offset="50%" stop-color="#06b6d4" stop-opacity="0.8" />
            <stop offset="100%" stop-color="#00f2ff" stop-opacity="0" />
          </linearGradient>
        </defs>

        <text x="30" y="50" fill="#38bdf8" font-family="monospace" font-size="14">VIEW: SEGMENTATION-BGCOLOR (CHROMA KEY CUTOUT)</text>
        <text x="30" y="75" fill="#64748b" font-family="monospace" font-size="14">FRAME: ${frameNumber} | SUBJECT PERFECTLY ISOLATED</text>
      </svg>
    `;
  } else if (viewMode === "ObjectRemoval") {
    // Beautiful scenic background with subject entirely gone!
    svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="100%" height="100%">
        <!-- Cyberpunk Skyline Background -->
        <rect width="1280" height="720" fill="url(#skyGrad)" />
        
        <!-- Distant mountains -->
        <path d="M 0 520 L 300 380 L 600 500 L 950 320 L 1280 480 L 1280 720 L 0 720 Z" fill="#18112c" opacity="0.9" />
        <path d="M 0 580 L 450 480 L 800 560 L 1100 450 L 1280 540 L 1280 720 L 0 720 Z" fill="#110a24" />
        
        <!-- Retro neon landscape grid line -->
        <line x1="0" y1="580" x2="1280" y2="580" stroke="#f43f5e" stroke-width="4" opacity="0.7" />
        
        <!-- Soft shimmering light ripple at the location where the drone WAS (Simulating inpainting!) -->
        <g opacity="0.4">
          <circle cx="${botX}" cy="${botY}" r="90" fill="url(#shimmerGrad)" />
          <text x="${botX - 50}" y="${botY - 5}" fill="#a78bfa" font-family="sans-serif" font-size="11" font-weight="bold" opacity="0.6" tracking-wide="1">INPAINTED</text>
        </g>

        <!-- Definitions for gradients -->
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#02000a" />
            <stop offset="40%" stop-color="#0e0720" />
            <stop offset="80%" stop-color="#2c1654" />
            <stop offset="100%" stop-color="#4c1d95" />
          </linearGradient>
          <radialGradient id="shimmerGrad">
            <stop offset="0%" stop-color="#c084fc" stop-opacity="0.4" />
            <stop offset="50%" stop-color="#818cf8" stop-opacity="0.1" />
            <stop offset="100%" stop-color="#000000" stop-opacity="0" />
          </radialGradient>
        </defs>

        <text x="30" y="50" fill="#a78bfa" font-family="monospace" font-size="14">VIEW: OBJECT-REMOVAL (AI INPAINTED BACKFILL)</text>
        <text x="30" y="75" fill="#6d28d9" font-family="monospace" font-size="14">DRONE TEMPORALLY ERASED | TEMPORAL CONSISTENCY: 100%</text>
      </svg>
    `;
  } else {
    // Default (None) or Segmentation-Edit: Complete base scene + green overlay + click points
    const drawMask = viewMode === "Segmentation-Edit";

    svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="100%" height="100%">
        <!-- Cyberpunk Skyline Background -->
        <rect width="1280" height="720" fill="url(#skyGrad)" />
        
        <!-- Distant mountains -->
        <path d="M 0 520 L 300 380 L 600 500 L 950 320 L 1280 480 L 1280 720 L 0 720 Z" fill="#18112c" opacity="0.9" />
        <path d="M 0 580 L 450 480 L 800 560 L 1100 450 L 1280 540 L 1280 720 L 0 720 Z" fill="#110a24" />
        
        <!-- Grid horizontal lines for synthwave aesthetic -->
        <line x1="0" y1="580" x2="1280" y2="580" stroke="#f43f5e" stroke-width="4" opacity="0.7" />
        <line x1="0" y1="620" x2="1280" y2="620" stroke="#f43f5e" stroke-width="2" opacity="0.4" />
        <line x1="0" y1="670" x2="1280" y2="670" stroke="#f43f5e" stroke-width="1" opacity="0.2" />

        <!-- Floating ambient glowing stars -->
        <circle cx="150" cy="120" r="1.5" fill="#fff" opacity="0.6"/>
        <circle cx="350" cy="80" r="2" fill="#fff" opacity="0.8"/>
        <circle cx="850" cy="160" r="1.5" fill="#fff" opacity="0.5"/>
        <circle cx="1050" cy="100" r="2.5" fill="#fff" opacity="0.9"/>
        
        <!-- Thruster Flame -->
        <path d="M ${botX - 20} ${botY + 50} L ${botX} ${botY + 100 + (frameNumber % 3) * 6} L ${botX + 20} ${botY + 50} Z" fill="url(#flameGrad)" />

        <!-- Drone Base Render -->
        <g>
          <!-- Outer Orbit Ring -->
          <circle cx="${botX}" cy="${botY}" r="90" stroke="#06b6d4" stroke-dasharray="15 8" fill="none" stroke-width="4" />
          
          <!-- Main Chassis -->
          <circle cx="${botX}" cy="${botY}" r="55" fill="#1e293b" stroke="#38bdf8" stroke-width="6" />
          <circle cx="${botX}" cy="${botY}" r="45" fill="#334155" />
          
          <!-- Sensor Visor -->
          <rect x="${botX - 35}" y="${botY - 12}" width="70" height="24" rx="12" fill="#020617" stroke="#1e293b" stroke-width="2" />
          
          <!-- Glowing Eye -->
          <circle cx="${botX}" cy="${botY}" r="7" fill="#f43f5e" />
          <circle cx="${botX}" cy="${botY}" r="2" fill="#ffffff" />
        </g>

        <!-- Dynamic green SAM2 tracking overlay mask (Only shown in Segmentation-Edit!) -->
        ${drawMask ? `
        <g opacity="0.7">
          <!-- Main Chassis Overlay -->
          <circle cx="${botX}" cy="${botY}" r="56" fill="rgba(16, 185, 129, 0.45)" stroke="#10b981" stroke-width="4" />
          <!-- Outer ring Tracking overlay -->
          <circle cx="${botX}" cy="${botY}" r="91" stroke="#10b981" stroke-dasharray="10 5" fill="none" stroke-width="3" />
          <!-- Thruster Tracking overlay -->
          <path d="M ${botX - 22} ${botY + 52} L ${botX} ${botY + 102 + (frameNumber % 3) * 6} L ${botX + 22} ${botY + 52} Z" fill="rgba(16, 185, 129, 0.35)" stroke="#10b981" stroke-width="2" />
        </g>
        ` : ""}

        <!-- Click points rendered into the SVG directly for perfect visual sync -->
        ${clicks.map((pt, i) => `
          <g>
            <circle cx="${pt.x}" cy="${pt.y}" r="8" fill="${pt.label === 1 ? "#10b981" : "#ef4444"}" stroke="#ffffff" stroke-width="2" />
            <text x="${pt.x}" y="${pt.y + 3}" fill="#ffffff" font-family="sans-serif" font-size="10" font-weight="bold" text-anchor="middle">${pt.label === 1 ? "+" : "-"}</text>
          </g>
        `).join("")}

        <!-- Definitions for gradients -->
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#02000a" />
            <stop offset="40%" stop-color="#0e0720" />
            <stop offset="80%" stop-color="#2c1654" />
            <stop offset="100%" stop-color="#4c1d95" />
          </linearGradient>
          <linearGradient id="flameGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f43f5e" />
            <stop offset="60%" stop-color="#fb7185" stop-opacity="0.8" />
            <stop offset="100%" stop-color="#fda4af" stop-opacity="0" />
          </linearGradient>
        </defs>

        <text x="30" y="50" fill="#10b981" font-family="monospace" font-size="14" font-weight="bold">
          VIEW: ${viewMode.toUpperCase()} ${drawMask ? "(SAM2 ACTIVE SEGMENTATION MASK)" : ""}
        </text>
        <text x="30" y="75" fill="#94a3b8" font-family="monospace" font-size="14">
          FRAME: ${frameNumber} | CLICKS: ${clicks.length} | MODEL: SAM2.1 HIERA
        </text>
      </svg>
    `;
  }

  res.setHeader("Content-Type", "image/svg+xml");
  res.send(svgContent);
});

// 8. Mask PNG endpoint
app.get("/mask", (req, res) => {
  const frameNumber = parseInt(req.query.frame_number as string, 10) || 0;
  
  // Return simple black-and-white mask SVG
  const cycle = (frameNumber % 120) / 120;
  const pingpong = Math.sin(cycle * Math.PI);
  const botX = 200 + pingpong * 880;
  const botY = 360 + Math.sin(frameNumber * 0.15) * 80;

  const maskSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="100%" height="100%" style="background:#000000;">
      <!-- Solid White mask representing segmented subject -->
      <circle cx="${botX}" cy="${botY}" r="65" fill="#ffffff" />
      <path d="M ${botX - 20} ${botY + 50} L ${botX} ${botY + 100} L ${botX + 20} ${botY + 50} Z" fill="#ffffff" />
    </svg>
  `;

  res.setHeader("Content-Type", "image/svg+xml");
  res.send(maskSvg);
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
