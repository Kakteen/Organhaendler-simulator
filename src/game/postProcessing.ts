import * as THREE from 'three';

/**
 * Screen-Space Reflections (SSR) shader pass.
 * Reflects the scene geometry onto wet surfaces (streets, puddles) using screen-space raymarching.
 * Designed for cyberpunk wet-street neon reflections.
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

    float unpackRGBAToLinear(const in vec4 v) {
      const vec4 bitShift = vec4(
        1.0 / (256.0 * 256.0 * 256.0),
        1.0 / (256.0 * 256.0),
        1.0 / 256.0,
        1.0
      );
      return dot(bitShift, v);
    }

    float getDepth(const in vec2 uv) {
      return unpackRGBAToLinear(texture2D(tDepth, uv));
    }

    vec3 getNormal(const in vec2 uv) {
      return texture2D(tNormal, uv).rgb * 2.0 - 1.0;
    }

    vec3 getWorldPosition(const in vec2 uv, const in float depthLinear) {
      vec2 ndc = uv * 2.0 - 1.0;
      ndc.y *= -1.0;
      // Convert linear [0,1] depth to NDC [-1,1] for perspective projection
      float zEye = depthLinear * (cameraFar - cameraNear) + cameraNear;
      float depth = ((cameraFar + cameraNear) * zEye - 2.0 * cameraFar * cameraNear) /
                    ((cameraFar - cameraNear) * zEye);
      vec4 clip = vec4(ndc, depth, 1.0);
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
      float lastDepth = 0.0;

      for (int i = 0; i < 64; i++) {
        if (currentStep > float(maxSteps)) break;
        if (currUv.x < 0.0 || currUv.x > 1.0 || currUv.y < 0.0 || currUv.y > 1.0) break;

        currPos += reflectDir * stepSize;
        currNDC = cameraProjectionMatrix * cameraInverseViewMatrix * vec4(currPos, 1.0);
        currNDC /= currNDC.w;
        currUv = currNDC.xy * 0.5 + 0.5;
        currUv.y = 1.0 - currUv.y;

        if (currUv.x < 0.0 || currUv.x > 1.0 || currUv.y < 0.0 || currUv.y > 1.0) break;

        lastDepth = getDepth(currUv);

        // Depth test: convert currNDC.z (NDC [-1,1]) to linear depth [0,1]
        // for proper comparison with texture depth (both linear [0,1])
        float zEye = (2.0 * cameraFar * cameraNear) /
                     ((cameraFar + cameraNear) - currNDC.z * (cameraFar - cameraNear));
        float currDepthLinear = (zEye - cameraNear) / (cameraFar - cameraNear);
        if (currDepthLinear > lastDepth + 0.001) {
          // Interpolate hit point using linear depths
          float t = thickness / (thickness + abs(currDepthLinear - lastDepth));
          vec3 hitPos = rayOrigin + reflectDir * (currentStep + stepSize * t);
          reflection = intensity * (1.0 - currentStep / float(maxSteps)) * fade;
          break;
        }
        currentStep += 1.0;
      }

      vec3 color = texture2D(tDiffuse, uv).rgb;
      vec3 reflectColor = vec3(0.0);

      if (reflection > 0.001) {
        vec2 hitNDC = currUv * 2.0 - 1.0;
        hitNDC.y *= -1.0;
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
    contrast: { value: 1.15 },
    saturation: { value: 1.05 },
    vibrance: { value: 0.08 },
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

    vec3 rgbToHsl(vec3 c) {
      vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
      vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
      vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
      float d = q.x - min(q.w, q.y);
      float e = min(0.001, d);
      float h = abs((q.w - q.y) / (6.0 * d + e));
      float l = q.z + q.w * 0.5;
      return vec3(h, d / (l < 0.5 ? 2.0 * l : 2.0 - 2.0 * l) * (1.0 - 1.0 / (1.0 + abs(d))), l);
    }

    vec3 hslToRgb(vec3 c) {
      vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
      rgb = rgb * rgb * (3.0 - 2.0 * rgb);
      return c.z + mix(vec3(0.0), rgb, c.y);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 color = tex.rgb * exposure;

      // Contrast around 0.5
      color = (color - 0.5) * contrast + 0.5;

      // Saturation via HSL
      vec3 hsl = rgbToHsl(color);
      hsl.y *= saturation;
      color = hslToRgb(hsl);

      // Vibrance (boosts muted colors)
      float avg = (color.r + color.g + color.b) / 3.0;
      vec3 vibrated = mix(color, avg, vibrance);
      color = mix(color, vibrated, 1.0 - vibrance);

      // Shadow/highlight tinting (cyberpunk teal/orange)
      vec3 tint = mix(tintShadows, tintHighlights, tintBalance);
      float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
      float tintAmount = smoothstep(0.15, 0.85, lum);
      color = mix(color, color * tint, tintAmount * 0.35);

      // Neon boost for emissive areas
      float maxC = max(color.r, max(color.g, color.b));
      color += smoothstep(0.6, 1.0, maxC) * vec3(0.05, 0.08, 0.12) * neonBoost;

      color = pow(color, vec3(1.0 / 2.2));
      gl_FragColor = vec4(color, tex.a);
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
    depthBuffer: true,
    stencilBuffer: false,
  });
  rt.texture.generateMipmaps = false;
  return rt;
}
