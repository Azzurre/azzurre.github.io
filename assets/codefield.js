// A decorative layer of excerpts and sketches from the projects on the page.
// Typeset the code once, then move the rows in response to the reader's scroll.
(() => {
  const source = `import numpy as np

def expectation(X, model):
    log_p = model.log_prob(X)
    scores = log_p + np.log(model.weights)
    scores -= scores.max(axis=1, keepdims=True)
    p = np.exp(scores)
    return p / p.sum(axis=1, keepdims=True)

def update_centres(X, p):
    counts = p.sum(axis=0)
    return (p.T @ X) / counts[:, None]


def split_text(text, chunk_size=500, overlap=100):
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


def retrieve_relevant_chunks(question, top_k=3):
    embedding_model = load_embedding_model()
    collection = load_chroma_collection()
    query = embedding_model.encode(question)
    return collection.query(
        query_embeddings=[query.tolist()],
        n_results=top_k
    )


import cv2
import mediapipe as mp

def get_landmark_point(landmarks, index, w, h):
    landmark = landmarks[index]
    x = int(landmark.x * w)
    y = int(landmark.y * h)
    return (x, y)

def classify_squat_depth(min_knee_angle):
    if min_knee_angle is None:
        return "No depth detected"
    if min_knee_angle <= 90:
        return "Good depth"
    elif min_knee_angle <= 110:
        return "Almost deep enough"


using UnityEngine;

void Spawn(Vector3 position)
{
    var enemy = pool.Get();
    enemy.transform.position = position;
    enemy.SetActive(true);
}

void Update()
{
    var delta = Time.deltaTime;
    transform.Rotate(axis, speed * delta);
}


`.split("\n");

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.id = "codefield";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;user-select:none;contain:strict";
  document.body.prepend(canvas);
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const contrast = matchMedia("(forced-colors: active)");
  let width, height, scale, texture, step, mobile, lanes, frame, motion, dark, artTop;

  function typeset() {
    const fontSize = mobile ? 11 : Math.min(17, Math.max(13, width / 94));
    step = Math.round(fontSize * 1.65);
    texture = document.createElement("canvas");
    texture.width = Math.ceil(fontSize * 35 * scale);
    texture.height = Math.round(step * source.length * scale);
    const ink = texture.getContext("2d");
    ink.scale(scale, scale);
    ink.font = `500 ${fontSize}px Consolas, "SFMono-Regular", monospace`;
    const [plain, keyword, name, literal] = dark
      ? ["#a2b5de", "#889aff", "#79cdff", "#63ecbb"]
      : ["#425983", "#243aff", "#0b5dd9", "#008973"];
    source.forEach((line, i) => {
      const y = (i + 0.74) * step;
      let x = 0;
      for (const token of line.match(/"[^"]*"|\w+|\s+|./g) || []) {
        ink.fillStyle = /^(def|import|as|return|if|is|elif|while|using|void|var)$/.test(token)
          ? keyword
          : /^(True|None|true|\d+|")/.test(token)
            ? literal
            : line.includes(token + "(") || /^(np|cv2|Time|transform)$/.test(token)
              ? name
              : plain;
        ink.fillText(token, x, y);
        x += ink.measureText(token).width;
      }
    });
    // Fade long lines before the next column, even when the viewport is narrow.
    const fade = ink.createLinearGradient(0, 0, Math.min(width * (mobile ? 0.69 : 0.35), fontSize * 34), 0);
    fade.addColorStop(0, "#000");
    fade.addColorStop(0.62, "#000");
    fade.addColorStop(1, "transparent");
    ink.globalCompositeOperation = "destination-in";
    ink.fillStyle = fade;
    ink.fillRect(0, 0, texture.width, texture.height);
  }

  function paint() {
    frame = 0;
    if (contrast.matches) return;
    const scroll = motion ? Math.max(0, window.scrollY) : 0;
    const hero = motion ? Math.max(0, 1 - scroll / (height * 0.84)) : 0.26;
    ctx.clearRect(0, 0, width, height);
    for (const [left, offset, speed, zoom] of lanes) {
      const lineHeight = step * zoom;
      const shift = offset * lineHeight + scroll * speed;
      const first = Math.floor(shift / lineHeight);
      const x = width * left + Math.sin(shift / 240) * 13;
      const focus = height * (0.46 + 0.19 * Math.sin(shift / 270));
      for (let row = first; row * lineHeight < height + shift; row++) {
        const i = row % source.length;
        if (!source[i]) continue;
        const y = row * lineHeight - shift;
        const distance = Math.abs(y - focus) / lineHeight;
        const brightness = Math.max(0, 1 - distance / 2.2);
        const cadence = 0.71 + 0.29 * Math.cos(row * 0.48);
        const nearArt = mobile && motion && y + scroll > artTop && y + scroll < artTop + width * 0.78;
        ctx.globalAlpha = Math.min(
          1,
          (cadence + brightness * 0.8) * (dark ? 0.28 : 0.26) * (nearArt ? 2.15 : mobile ? 0.67 : 1),
        );
        ctx.drawImage(
          texture,
          0,
          i * step * scale,
          texture.width,
          step * scale,
          x,
          y,
          (texture.width / scale) * zoom,
          lineHeight,
        );
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    const fade = ctx.createLinearGradient(0, 0, width, 0);
    const stops = mobile
      ? [
          [0, 0.79],
          [0.12, 0.28],
          [0.45, 0.19],
          [0.78, 0.27],
          [1, 0.78],
        ]
      : [
          [0, 0.98],
          [0.06, 0.6],
          [0.11, 0.15],
          [0.37, 0.13],
          [0.46, 0.075 + 0.64 * hero],
          [0.55, 0.09 + 0.81 * hero],
          [0.85, 0.095 + 0.58 * hero],
          [0.91, 0.13 + 0.61 * hero],
          [0.96, 0.77],
          [1, 0.36],
        ];
    for (const [at, alpha] of stops) fade.addColorStop(at, `rgba(0,0,0,${alpha})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }

  function onScroll() {
    if (motion && !frame) frame = requestAnimationFrame(paint);
  }

  function setup() {
    cancelAnimationFrame(frame);
    motion = !reduced.matches && root.dataset.motion !== "off" && !contrast.matches;
    dark = root.dataset.theme === "dark";
    canvas.hidden = contrast.matches;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height || contrast.matches) return;
    mobile = width <= 700;
    artTop = (document.querySelector(".sculpture")?.getBoundingClientRect().top ?? height) + window.scrollY;
    scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    lanes = mobile
      ? [
          [-0.1, 3, 0.39, 1],
          [0.48, 39, 0.22, 0.89],
        ]
      : [
          [-0.03, 13, 0.35, 1],
          [0.44, 62, 0.19, 0.89],
          [0.78, 33, 0.5, 1.06],
        ];
    typeset();
    paint();
  }

  new MutationObserver(setup).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-motion"],
  });
  reduced.addEventListener("change", setup);
  contrast.addEventListener("change", setup);
  window.addEventListener("resize", setup);
  window.addEventListener("scroll", onScroll, { passive: true });
  setup();
})();
