import * as THREE from 'three';

/**
 * Screen-Space Reflections (SSR) shader pass.
 * Reflects the scene geometry onto wet surfaces (streets, puddles) using screen-space raymarching.
 * Designed for cyberpunk wet-street neon reflections.
 *
 * Depth handling: MeshDepthMaterial with RGBADepthPacking writes packDepthToRGBA(fragCoordZ)
 * where fragCoordZ = (NDC_z + 1) / 2 (non-linear [0,1] depth). We unpack it and use NDC z
 * directly for world-position reconstruction and depth comparison.
 */
export const SSRShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    tNormal: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 440 },
    cameraProjectionMatrix: { value: new THREE.Matrix4() },
    cameraInverseProjectionMatrix: { value: new THREE.Matrix4() },
    cameraInverseViewMatrix: { value: new THREE.Matrix4() },
    aspect: { value: 1 },
    fallbackColor: { value: new THREE.Color(0x030712) },
    maxSteps: { value: 64 },
    stepSize: { value: 0.02 },
    thickness: { value: 0.015 },
    fade: { value: 0.95 },
    reflectionBlur: { value: 0.15 },
    intensity: { value: 0.8 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform sampler2D tNormal;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform mat4 cameraProjectionMatrix;
    uniform mat4 cameraInverseProjectionMatrix;
    uniform mat4 cameraInverseViewMatrix;
    uniform float aspect;
    uniform vec3 fallbackColor;
    uniform int maxSteps;
    uniform float stepSize;
    uniform float thickness;
    uniform float fade;
    uniform float reflectionBlur;
    uniform float intensity;

    varying vec2 vUv;

    float unpackRGBAToDepth(const in vec4 v) {
      const vec4 bitShift = vec4(
        1.0 / (256.0 * 256.0 * 256.0),
        1.0 / (256.0 * 256.0),
        1.0 / 256.0,
        1.0
      );
      return dot(bitShift, v);
    }

    float getDepth(const in vec2 uv) {
      return unpackRGBAToDepth(texture2D(tDepth, uv));
    }

    vec3 getNormal(const in vec2 uv) {
      return texture2D(tNormal, uv).rgb * 2.0 - 1.0;
    }

    vec3 getWorldPosition(const in vec2 uv, const in float depth) {
      // depth is non-linear [0,1] from texture (= (NDC_z + 1) / 2)
      vec2 ndc = uv * 2.0 - 1.0;
      ndc.y *= -1.0;
      float ndcZ = depth * 2.0 - 1.0;
      vec4 clip = vec4(ndc, ndcZ, 1.0);
      vec4 view = cameraInverseProjectionMatrix * clip;
      view /= view.w;
      vec4 world = cameraInverseViewMatrix * view;
      return world.xyz / world.w;
    }

    void main() {
      vec2 uv = vUv;
      float depth = getDepth(uv);
      if (depth >= 1.0) {
        gl_FragColor = vec4(fallbackColor, 1.0);
        return;
      }

      vec3 worldPos = getWorldPosition(uv, depth);
      vec3 normal = getNormal(uv);

      // View ray in world space
      vec3 viewDir = normalize(cameraInverseViewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz;
      vec3 camPos = (cameraInverseViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vec3 rayOrigin = worldPos + normal * 0.01; // offset to avoid self-intersection

      // Reflect view direction around surface normal
      vec3 reflectDir = reflect(normalize(camPos - worldPos), normal);

      // Raymarch
      float currentStep = 0.0;
      vec3 currPos = rayOrigin;
      vec4 currNDC = cameraProjectionMatrix * cameraInverseViewMatrix * vec4(currPos, 1.0);
      currNDC /= currNDC.w;
      vec2 currUv = currNDC.xy * 0.5 + 0.5;
      currUv.y = 1.0 - currUv.y;

      float reflection = 0.0;

      for (int i = 0; i < 64; i++) {
        if (currentStep > float(maxSteps)) break;
        if (currUv.x < 0.0 || currUv.x > 1.0 || currUv.y < 0.0 || currUv.y > 1.0) break;

        currPos += reflectDir * stepSize;
        currNDC = cameraProjectionMatrix * cameraInverseViewMatrix * vec4(currPos, 1.0);
        currNDC /= currNDC.w;
        currUv = currNDC.xy * 0.5 + 0.5;
        currUv.y = 1.0 - currUv.y;

        if (currUv.x < 0.0 || currUv.x > 1.0 || currUv.y < 0.0 || currUv.y > 1.0) break;

        float texDepth = getDepth(currUv);

        // Depth test: currNDC.z is NDC [-1,1], convert to [0,1] to match texture depth
        float currDepth = currNDC.z * 0.5 + 0.5;
        if (currDepth > texDepth + 0.001) {
          // Interpolate hit point
          float t = thickness / (thickness + abs(currDepth - texDepth));
          vec3 hitPos = rayOrigin + reflectDir * (currentStep + stepSize * t);
          reflection = intensity * (1.0 - currentStep / float(maxSteps)) * fade;
          break;
        }
        currentStep += 1.0;
      }

      vec3 color = texture2D(tDiffuse, uv).rgb;
      vec3 reflectColor = vec3(0.0);

      if (reflection > 0.001) {
        reflectColor = texture2D(tDiffuse, currUv).rgb;
      }

      vec3 final = mix(color, reflectColor, reflection * (1.0 - reflectionBlur));
      gl_FragColor = vec4(final, 1.0);
    }
  `,
};

/**
 * Color Grading shader pass for cyberpunk aesthetic.
 * Applies filmic tone mapping adjustments, contrast, saturation, and teal/orange tinting.
 */
export const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    exposure: { value: 1.12 },
    contrast: { value: 1.12 },
    saturation: { value: 1.45 },
    vibrance: { value: 0.25 },
    tintShadows: { value: new THREE.Color(0x0f172a) }, // dark teal
    tintHighlights: { value: new THREE.Color(0xfef08a) }, // warm amber
    tintBalance: { value: 0.5 },
    neonBoost: { value: 1.2 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float exposure;
    uniform float contrast;
    uniform float saturation;
    uniform float vibrance;
    uniform vec3 tintShadows;
    uniform vec3 tintHighlights;
    uniform float tintBalance;
    uniform float neonBoost;

    varying vec2 vUv;

    float saturate(float x) {
      return clamp(x, 0.0, 1.0);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      // Input is linear (before OutputPass tone mapping / sRGB)
      vec3 color = tex.rgb * exposure;

      // Contrast around 0.5 (pivot in linear space)
      color = (color - 0.5) * contrast + 0.5;
      color = clamp(color, 0.0, 1.0);

      // Saturation: simple and correct (multiply away from luminance)
      float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(lum), color, saturation);

      // Vibrance: boost muted colors, protect already-saturated ones
      float avg = (color.r + color.g + color.b) / 3.0;
      float vibranceAmount = vibrance * (1.0 - saturate(vibrance * 3.0));
      vec3 vibrated = mix(color, vec3(avg), vibranceAmount);
      color = mix(color, vibrated, 1.0 - vibranceAmount);

      // Cyberpunk teal/orange tint: shadows -> teal, highlights -> warm amber
      vec3 tintShadow = tintShadows;
      vec3 tintHigh = tintHighlights;
      vec3 tint = mix(tintShadow, tintHigh, tintBalance);
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = 1.0 - smoothstep(0.0, 0.45, luma);
      float highMask = smoothstep(0.45, 1.0, luma);
      color = color * (vec3(1.0) + tint * (shadowMask * 0.35 + highMask * 0.25));

      // Neon boost for emissive/bright areas
      float maxC = max(color.r, max(color.g, color.b));
      color += smoothstep(0.6, 1.0, maxC) * vec3(0.04, 0.06, 0.10) * neonBoost;

      // NOTE: no gamma here - OutputPass handles ACES tone mapping + sRGB conversion
      gl_FragColor = vec4(clamp(color, 0.0, 1.0), tex.a);
    }
  `,
};

/**
 * Cartoon/Toon shader pass.
 * Applies cel shading (light quantization), black outlines (Sobel on depth+normals),
 * and boosted saturation/contrast for a cartoon look.
 */
export const ToonShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    tNormal: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 440 },
    cameraProjectionMatrix: { value: new THREE.Matrix4() },
    cameraInverseProjectionMatrix: { value: new THREE.Matrix4() },
    cameraInverseViewMatrix: { value: new THREE.Matrix4() },
    aspect: { value: 1 },
    // Toon parameters - Schedule I style: flat colors + outlines
    lightBands: { value: 4 },        // flat shading bands
    outlineWidth: { value: 1.5 },    // outline thickness in pixels
    outlineColor: { value: new THREE.Color(0x000000) },
    outlineThreshold: { value: 0.15 }, // edge detection sensitivity
    saturationBoost: { value: 1.5 }, // color saturation multiplier
    contrastBoost: { value: 1.1 },   // moderate contrast (flat look)
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform sampler2D tNormal;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform mat4 cameraProjectionMatrix;
    uniform mat4 cameraInverseProjectionMatrix;
    uniform mat4 cameraInverseViewMatrix;
    uniform float aspect;
    uniform float texWidth;
    uniform float texHeight;
    uniform int lightBands;
    uniform float outlineWidth;
    uniform vec3 outlineColor;
    uniform float outlineThreshold;
    uniform float saturationBoost;
    uniform float contrastBoost;

    varying vec2 vUv;

    float unpackRGBAToDepth(const in vec4 v) {
      const vec4 bitShift = vec4(
        1.0 / (256.0 * 256.0 * 256.0),
        1.0 / (256.0 * 256.0),
        1.0 / 256.0,
        1.0
      );
      return dot(bitShift, v);
    }

    float getDepth(const in vec2 uv) {
      return unpackRGBAToDepth(texture2D(tDepth, uv));
    }

    vec3 getNormal(const in vec2 uv) {
      return texture2D(tNormal, uv).rgb * 2.0 - 1.0;
    }

    // Sobel edge detection on depth + normal
    float getOutline(const in vec2 uv, const in float pixelSize) {
      float depth = getDepth(uv);
      if (depth >= 1.0) return 0.0;
      
      vec3 normal = getNormal(uv);
      
      // Sample neighbors for Sobel
      float d00 = getDepth(uv + vec2(-pixelSize, -pixelSize));
      float d01 = getDepth(uv + vec2(0.0, -pixelSize));
      float d02 = getDepth(uv + vec2(pixelSize, -pixelSize));
      float d10 = getDepth(uv + vec2(-pixelSize, 0.0));
      float d12 = getDepth(uv + vec2(pixelSize, 0.0));
      float d20 = getDepth(uv + vec2(-pixelSize, pixelSize));
      float d21 = getDepth(uv + vec2(0.0, pixelSize));
      float d22 = getDepth(uv + vec2(pixelSize, pixelSize));

      vec3 n00 = getNormal(uv + vec2(-pixelSize, -pixelSize));
      vec3 n01 = getNormal(uv + vec2(0.0, -pixelSize));
      vec3 n02 = getNormal(uv + vec2(pixelSize, -pixelSize));
      vec3 n10 = getNormal(uv + vec2(-pixelSize, 0.0));
      vec3 n12 = getNormal(uv + vec2(pixelSize, 0.0));
      vec3 n20 = getNormal(uv + vec2(-pixelSize, pixelSize));
      vec3 n21 = getNormal(uv + vec2(0.0, pixelSize));
      vec3 n22 = getNormal(uv + vec2(pixelSize, pixelSize));

      // Depth Sobel (normalized to [0,1] range)
      float depthGx = (d02 + 2.0 * d12 + d22) - (d00 + 2.0 * d10 + d20);
      float depthGy = (d20 + 2.0 * d21 + d22) - (d00 + 2.0 * d01 + d02);
      float depthEdge = length(vec2(depthGx, depthGy)) * 8.0;

      // Normal Sobel
      vec3 normalGx = (n02 + 2.0 * n12 + n22) - (n00 + 2.0 * n10 + n20);
      vec3 normalGy = (n20 + 2.0 * n21 + n22) - (n00 + 2.0 * n01 + n02);
      float normalEdge = max(length(normalGx), length(normalGy)) * 2.0;

      return min(1.0, max(depthEdge, normalEdge));
    }

    void main() {
      vec2 uv = vUv;
      vec4 tex = texture2D(tDiffuse, uv);
      vec3 color = tex.rgb;

      // 1. Strong color saturation for solid flat colors
      float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(vec3(lum), color, saturationBoost);

      // 2. Cel shading - quantize luminance into minimal bands (flat look)
      float banded = floor(lum * float(lightBands)) / float(lightBands);
      color = color * (banded / max(lum, 0.001));

      // 3. Mild contrast boost
      color = (color - 0.5) * contrastBoost + 0.5;

      // 4. Bold black outline detection (depth + normal Sobel)
      float pixelSize = 1.0 / min(texWidth, texHeight);
      float outline = getOutline(uv, pixelSize * outlineWidth);
      outline = smoothstep(outlineThreshold, outlineThreshold + 0.02, outline);

      // 5. Apply bold outline
      color = mix(color, outlineColor, outline);

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), tex.a);
    }
  `,
};

/**
 * Creates a full-screen quad mesh for shader passes.
 */
export function createQuadMesh(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.MeshBasicMaterial();
  return new THREE.Mesh(geo, mat);
}

/**
 * Creates a depth texture render target matching the given size.
 */
export function createDepthRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
  const rt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  rt.texture.generateMipmaps = false;
  return rt;
}

/**
 * Creates a normal texture render target matching the given size.
 */
export function createNormalRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
  const rt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  rt.texture.generateMipmaps = false;
  return rt;
}
