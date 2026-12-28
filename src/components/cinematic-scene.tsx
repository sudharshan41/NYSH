"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";

const portraitPath = "/IMAGES/e109b1f6-74dd-478c-be3b-8b367ee73e4c_compressed_52.jpg";

function smoothstep(start: number, end: number, value: number) {
  const progress = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

type LetterMotion = {
  mesh: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[]
  >;
  material: THREE.MeshStandardMaterial;
  sideMaterial: THREE.MeshStandardMaterial;
  base: THREE.Vector3;
  origin: THREE.Vector3;
  originRotation: THREE.Euler;
  delay: number;
};

type AnimatedWord = {
  group: THREE.Group;
  letters: LetterMotion[];
  width: number;
  stagger: number;
  start: number;
  duration: number;
  fadeStart?: number;
  fadeEnd?: number;
};

const sceneDuration = 18;
const portraitGateTime = 10.2;

function FallbackStage() {
  return (
    <div className="nysh-intro__fallback" aria-hidden="true">
      <h1 className="nysh-intro__fallback-title">
        <span>NYSH</span>
        <span>COMMUNITY</span>
      </h1>
      <div className="nysh-intro__fallback-portrait">
        <Image src={portraitPath} alt="" fill priority sizes="38vw" />
      </div>
    </div>
  );
}

export function CinematicScene({
  run,
  onReady,
  onPortraitWait,
  onComplete,
}: {
  run: number;
  onReady: () => void;
  onPortraitWait: (waiting: boolean) => void;
  onComplete: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cancelled = false;
    let animationFrame = 0;
    let renderer: THREE.WebGLRenderer | undefined;
    let scene: THREE.Scene | undefined;
    let environmentTarget: THREE.WebGLRenderTarget | undefined;
    let disposeSceneResources: (() => void) | undefined;
    let portraitTexture: THREE.Texture | undefined;
    let portraitPoints: THREE.Points | undefined;
    let portraitUniforms: { [key: string]: THREE.IUniform<unknown> } | undefined;
    let communityDissolveUniforms: { [key: string]: THREE.IUniform<unknown> } | undefined;
    let ambientUniforms: { [key: string]: THREE.IUniform<unknown> } | undefined;
    let drawAtTime: ((time: number) => void) | undefined;
    let timelineStarted = false;
    let particlePortraitReady = false;
    let portraitUnavailable = false;
    let portraitWaitNotified = false;
    let completionSent = false;
    let timelineElapsed = 0;
    let previousFrameTime: number | undefined;
    let portraitFormedAt: number | undefined;
    const disposers: Array<() => void> = [];

    const advanceTimeline = (now: number) => {
      if (cancelled || !timelineStarted) return;

      if (document.visibilityState === "visible") {
        if (previousFrameTime !== undefined) {
          timelineElapsed = Math.min(
            sceneDuration,
            timelineElapsed + Math.min((now - previousFrameTime) / 1000, 0.05),
          );
          if (!particlePortraitReady && !portraitUnavailable) {
            timelineElapsed = Math.min(timelineElapsed, portraitGateTime);
          }
        }
        previousFrameTime = now;
        drawAtTime?.(timelineElapsed);

        const gatherProgress = portraitUniforms?.uGather.value;
        const portraitFormed = particlePortraitReady &&
          typeof gatherProgress === "number" && gatherProgress >= 1;
        if (portraitFormed && portraitFormedAt === undefined) {
          portraitFormedAt = timelineElapsed;
        }
        const portraitHeld = portraitUnavailable ||
          (portraitFormedAt !== undefined && timelineElapsed - portraitFormedAt >= 1.8);

        if (timelineElapsed >= sceneDuration && portraitHeld && !completionSent) {
          completionSent = true;
          onComplete();
          return;
        }
        if (
          timelineElapsed >= portraitGateTime &&
          !particlePortraitReady &&
          !portraitUnavailable
        ) {
          if (!portraitWaitNotified) {
            portraitWaitNotified = true;
            onPortraitWait(true);
          }
          return;
        }
      } else {
        previousFrameTime = undefined;
      }

      animationFrame = window.requestAnimationFrame(advanceTimeline);
    };

    const startTimeline = () => {
      if (cancelled || timelineStarted) return;
      timelineStarted = true;
      previousFrameTime = undefined;
      onReady();
      animationFrame = window.requestAnimationFrame(advanceTimeline);
    };

    const releasePortraitWait = () => {
      if (!portraitWaitNotified) return;
      portraitWaitNotified = false;
      previousFrameTime = undefined;
      onPortraitWait(false);
      if (timelineStarted && !cancelled) {
        animationFrame = window.requestAnimationFrame(advanceTimeline);
      }
    };

    const resetFrameClock = () => {
      previousFrameTime = undefined;
    };
    document.addEventListener("visibilitychange", resetFrameClock);
    disposers.push(() => document.removeEventListener("visibilitychange", resetFrameClock));

    const initialize = async () => {
      try {
        const [
          threeModule,
          fontLoaderModule,
          textGeometryModule,
          typefaceModule,
          roomEnvironmentModule,
          areaLightModule,
        ] = await Promise.all([
          import("three"),
          import("three/addons/loaders/FontLoader.js"),
          import("three/addons/geometries/TextGeometry.js"),
          import("three/examples/fonts/optimer_bold.typeface.json"),
          import("three/addons/environments/RoomEnvironment.js"),
          import("three/addons/lights/RectAreaLightUniformsLib.js"),
        ]);

        if (cancelled) return;

        const THREE = threeModule;
        const { FontLoader } = fontLoaderModule;
        const { TextGeometry } = textGeometryModule;
        const { RoomEnvironment } = roomEnvironmentModule;
        const { RectAreaLightUniformsLib } = areaLightModule;
        const font = new FontLoader().parse(typefaceModule.default);
        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x07090d, 0.012);

        const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
        camera.position.set(0, 0, 22);

        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
          stencil: false,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.25;
        RectAreaLightUniformsLib.init();

        const roomEnvironment = new RoomEnvironment();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        try {
          pmremGenerator.compileCubemapShader();
          environmentTarget = pmremGenerator.fromScene(roomEnvironment);
          scene.environment = environmentTarget.texture;
          scene.environmentIntensity = 1.65;
        } finally {
          roomEnvironment.dispose();
          pmremGenerator.dispose();
        }

        const ambientLight = new THREE.AmbientLight(0x77818c, 0.58);
        const keyLight = new THREE.DirectionalLight(0xe8edf2, 4.8);
        keyLight.position.set(-4, 6, 10);
        const fillLight = new THREE.DirectionalLight(0x8f9ba8, 2.4);
        fillLight.position.set(5, -2, 7);
        const rimLight = new THREE.PointLight(0xffffff, 44, 55, 2);
        rimLight.position.set(-8, 0, 5);
        const titleStrip = new THREE.RectAreaLight(0xf1f4f8, 7.5, 1.25, 10);
        titleStrip.position.set(-8, 1.5, 7);
        titleStrip.lookAt(0, 0, 0);
        const titleFill = new THREE.RectAreaLight(0x929eac, 2.8, 7, 0.75);
        titleFill.position.set(1, -6, 5);
        titleFill.lookAt(0, 0, 0);
        scene.add(ambientLight, keyLight, fillLight, rimLight, titleStrip, titleFill);

        const beamUniforms = {
          uTime: { value: 0 },
          uPower: { value: 0 },
        };
        const beamMaterial = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          blending: THREE.AdditiveBlending,
          uniforms: beamUniforms,
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uPower;
            varying vec2 vUv;
            void main() {
              float distanceFromCore = abs(vUv.x - 0.5);
              float core = exp(-distanceFromCore * 110.0);
              float haze = exp(-distanceFromCore * 18.0);
              float verticalFalloff = smoothstep(0.0, 0.12, vUv.y) *
                (1.0 - smoothstep(0.78, 1.0, vUv.y));
              float shimmer = 0.9 + 0.1 * sin(uTime * 3.0);
              float alpha = (core * 0.48 + haze * 0.055) * verticalFalloff * uPower * shimmer;
              gl_FragColor = vec4(vec3(0.84, 0.89, 0.96), alpha);
            }
          `,
        });
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamMaterial);
        beam.position.set(0, 0, -3);
        beam.renderOrder = 1;
        scene.add(beam);

        const metal = new THREE.MeshPhysicalMaterial({
          color: 0xd6dce4,
          metalness: 0.92,
          roughness: 0.19,
          envMapIntensity: 2.2,
          clearcoat: 0.9,
          clearcoatRoughness: 0.16,
          emissive: 0x11151b,
          emissiveIntensity: 0.08,
          transparent: true,
          depthWrite: false,
        });
        const sideMetal = new THREE.MeshPhysicalMaterial({
          color: 0x727d8a,
          metalness: 0.96,
          roughness: 0.27,
          envMapIntensity: 1.7,
          clearcoat: 0.55,
          clearcoatRoughness: 0.2,
          transparent: true,
          depthWrite: false,
        });
        disposeSceneResources = () => {
          scene?.traverse((object) => {
            if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
              object.geometry.dispose();
              if (Array.isArray(object.material)) {
                object.material.forEach((material) => material.dispose());
              } else {
                object.material.dispose();
              }
            }
          });
          metal.dispose();
          sideMetal.dispose();
        };

        let seed = 1837;
        const random = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };

        const words: AnimatedWord[] = [];
        const viewport = { width: 1, height: 1, visibleWidth: 1, visibleHeight: 1 };
        let portraitBaseSize = 0;
        const cameraReferenceDistance = 18;
        const updateViewport = () => {
          const bounds = container.getBoundingClientRect();
          if (!bounds.width || !bounds.height || !renderer) return;
          camera.aspect = bounds.width / bounds.height;
          camera.updateProjectionMatrix();
          renderer.setSize(bounds.width, bounds.height, false);
          viewport.width = bounds.width;
          viewport.height = bounds.height;
          viewport.visibleHeight = 2 * cameraReferenceDistance *
            Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          viewport.visibleWidth = viewport.visibleHeight * camera.aspect;
          beam.scale.set(viewport.visibleWidth * 1.25, viewport.visibleHeight * 1.5, 1);
        };
        updateViewport();

        const buildWord = (
          text: string,
          size: number,
          y: number,
          start: number,
          stagger: number,
          duration: number,
          fadeStart?: number,
          fadeEnd?: number,
        ) => {
          const group = new THREE.Group();
          const letters: LetterMotion[] = [];
          const geometries = Array.from(text, (character) => new TextGeometry(character, {
            font,
            size,
            depth: size * 0.24,
            curveSegments: 14,
            bevelEnabled: true,
            bevelSegments: 4,
            bevelSize: size * 0.025,
            bevelThickness: size * 0.035,
          }));
          const widths = geometries.map((geometry) => {
            geometry.computeBoundingBox();
            const bounds = geometry.boundingBox;
            return bounds ? bounds.max.x - bounds.min.x : size * 0.6;
          });
          const advances = Array.from(text, (character, index) => {
            const glyph = font.data.glyphs[character];
            return glyph ? (glyph.ha / font.data.resolution) * size : widths[index];
          });
          const spacing = size * 0.035;
          const wordWidth = advances.reduce((total, advance) => total + advance, 0) +
            spacing * Math.max(0, widths.length - 1);
          let cursor = -wordWidth / 2;

          geometries.forEach((geometry, index) => {
            const bounds = geometry.boundingBox;
            const width = widths[index];
            if (bounds) {
              geometry.translate(
                -(bounds.min.x + width / 2),
                -((bounds.min.y + bounds.max.y) / 2),
                0,
              );
            }

            const material = metal.clone();
            const edgeMaterial = sideMetal.clone();
            const mesh = new THREE.Mesh(geometry, [material, edgeMaterial]);
            mesh.position.set(cursor + advances[index] / 2, 0, 0);
            mesh.renderOrder = 3;
            const base = mesh.position.clone();
            const direction = index % 2 === 0 ? -1 : 1;
            const origin = new THREE.Vector3(
              base.x + direction * (viewport.visibleWidth * 0.42 + random() * 1.5),
              (random() - 0.5) * viewport.visibleHeight * 0.78,
              -8 - random() * 7,
            );
            const originRotation = new THREE.Euler(
              (random() - 0.5) * 1.25,
              direction * (0.85 + random() * 0.8),
              (random() - 0.5) * 0.8,
            );
            mesh.position.copy(origin);
            mesh.rotation.copy(originRotation);
            material.opacity = 0;
            group.add(mesh);
            letters.push({
              mesh,
              material,
              sideMaterial: edgeMaterial,
              base,
              origin,
              originRotation,
              delay: index * stagger,
            });
            cursor += advances[index] + spacing;
          });

          group.position.y = y;
          scene?.add(group);
          const word: AnimatedWord = {
            group,
            letters,
            width: wordWidth,
            stagger,
            start,
            duration,
            fadeStart,
            fadeEnd,
          };
          words.push(word);
          return word;
        };

        const ambientCount = window.matchMedia("(max-width: 600px)").matches ? 850 : 1500;
        const ambientGeometry = new THREE.BufferGeometry();
        const ambientNormalized = new Float32Array(ambientCount * 3);
        const ambientPositions = new Float32Array(ambientCount * 3);
        const ambientSizes = new Float32Array(ambientCount);
        const ambientSeeds = new Float32Array(ambientCount);
        for (let index = 0; index < ambientCount; index += 1) {
          const offset = index * 3;
          ambientNormalized[offset] = random() - 0.5;
          ambientNormalized[offset + 1] = random() - 0.5;
          ambientNormalized[offset + 2] = -8 + random() * 7;
          ambientPositions[offset] = ambientNormalized[offset] * viewport.visibleWidth * 1.7;
          ambientPositions[offset + 1] = ambientNormalized[offset + 1] * viewport.visibleHeight * 1.35;
          ambientPositions[offset + 2] = ambientNormalized[offset + 2];
          ambientSizes[index] = 0.45 + random() * 1.7;
          ambientSeeds[index] = random();
        }
        ambientGeometry.setAttribute("position", new THREE.BufferAttribute(ambientPositions, 3));
        ambientGeometry.setAttribute("aSize", new THREE.BufferAttribute(ambientSizes, 1));
        ambientGeometry.setAttribute("aSeed", new THREE.BufferAttribute(ambientSeeds, 1));
        ambientUniforms = {
          uTime: { value: 0 },
          uStatic: { value: 0 },
          uIgnition: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
        };
        const ambientMaterial = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: ambientUniforms,
          vertexShader: `
            uniform float uTime;
            uniform float uStatic;
            uniform float uIgnition;
            uniform float uPixelRatio;
            attribute float aSize;
            attribute float aSeed;
            varying float vAlpha;
            void main() {
              vec3 drift = position;
              float orbit = aSeed * 6.2831853 + uTime * (0.42 + aSeed * 0.24);
              drift.x += sin(uTime * 0.24 + aSeed * 18.0) * 0.08 +
                sin(orbit) * (0.08 + aSeed * 0.2) * uIgnition;
              drift.y += cos(uTime * 0.19 + aSeed * 14.0) * 0.08 +
                (cos(orbit) - 1.0) * (0.04 + aSeed * 0.14) * uIgnition;
              vec4 viewPosition = modelViewMatrix * vec4(drift, 1.0);
              gl_Position = projectionMatrix * viewPosition;
              gl_PointSize = aSize * uPixelRatio * (18.0 / max(1.0, -viewPosition.z));
              float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + aSeed * 3.0) + aSeed * 60.0);
              vAlpha = twinkle * (0.12 + uStatic * 0.72);
            }
          `,
          fragmentShader: `
            varying float vAlpha;
            void main() {
              float radius = length(gl_PointCoord - vec2(0.5));
              float core = 1.0 - smoothstep(0.08, 0.5, radius);
              if (core * vAlpha < 0.025) discard;
              gl_FragColor = vec4(vec3(0.82, 0.86, 0.91), core * vAlpha);
            }
          `,
        });
        const ambientPoints = new THREE.Points(ambientGeometry, ambientMaterial);
        ambientPoints.renderOrder = 4;
        scene.add(ambientPoints);

        const nysh = buildWord("NYSH", 2.8, 0.2, 2.05, 0.3, 1.02, 7.85, 8.7);
        const community = buildWord("COMMUNITY", 1.48, -1.75, 8.05, 0.13, 0.92, 10.25, 11.15);

        const createCommunityDissolve = (word: AnimatedWord) => {
          const particlesPerLetter = 260;
          const count = word.letters.length * particlesPerLetter;
          const positions = new Float32Array(count * 3);
          const directions = new Float32Array(count * 3);
          const seeds = new Float32Array(count);
          let particleIndex = 0;

          for (const letter of word.letters) {
            const vertices = letter.mesh.geometry.getAttribute("position");
            for (let index = 0; index < particlesPerLetter; index += 1) {
              const vertexIndex = Math.floor(random() * vertices.count);
              const offset = particleIndex * 3;
              const x = letter.base.x + vertices.getX(vertexIndex);
              const y = vertices.getY(vertexIndex);
              const angle = Math.atan2(y, x) + (random() - 0.5) * 0.9;
              positions[offset] = x;
              positions[offset + 1] = y;
              positions[offset + 2] = vertices.getZ(vertexIndex) + 0.04;
              directions[offset] = Math.cos(angle);
              directions[offset + 1] = Math.sin(angle);
              directions[offset + 2] = (random() - 0.5) * 0.8;
              seeds[particleIndex] = random();
              particleIndex += 1;
            }
          }

          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
          geometry.setAttribute("aDirection", new THREE.BufferAttribute(directions, 3));
          geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
          communityDissolveUniforms = {
            uTime: { value: 0 },
            uDissolve: { value: 0 },
            uPixelRatio: { value: renderer?.getPixelRatio() ?? 1 },
          };
          const material = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
            blending: THREE.AdditiveBlending,
            uniforms: communityDissolveUniforms,
            vertexShader: `
              uniform float uTime;
              uniform float uDissolve;
              uniform float uPixelRatio;
              attribute vec3 aDirection;
              attribute float aSeed;
              varying float vAlpha;
              void main() {
                float travel = smoothstep(0.02, 0.72, uDissolve);
                vec3 point = position + aDirection * travel * (0.35 + aSeed * 2.4);
                point.z += sin(travel * 3.14159265) * (0.25 + aSeed * 0.55);
                vec4 viewPosition = modelViewMatrix * vec4(point, 1.0);
                gl_Position = projectionMatrix * viewPosition;
                gl_PointSize = (1.1 + aSeed * 1.1) * uPixelRatio *
                  (18.0 / max(1.0, -viewPosition.z));
                float appear = smoothstep(0.03, 0.22, uDissolve);
                float disappear = 1.0 - smoothstep(0.7, 1.0, uDissolve);
                float shimmer = 0.82 + 0.18 * sin(uTime * 5.0 + aSeed * 60.0);
                vAlpha = appear * disappear * shimmer;
              }
            `,
            fragmentShader: `
              varying float vAlpha;
              void main() {
                float radius = length(gl_PointCoord - vec2(0.5));
                float core = 1.0 - smoothstep(0.14, 0.48, radius);
                if (core * vAlpha < 0.025) discard;
                gl_FragColor = vec4(vec3(0.9, 0.93, 0.98), core * vAlpha);
              }
            `,
          });
          const points = new THREE.Points(geometry, material);
          points.renderOrder = 6;
          word.group.add(points);
        };
        createCommunityDissolve(community);

        const updateWord = (word: AnimatedWord, time: number) => {
          const scale = Math.min(1, (viewport.visibleWidth * 0.9) / word.width);
          word.group.scale.setScalar(scale);
          word.group.rotation.y = -0.12 + Math.sin(time * 0.22) * 0.055;
          word.group.rotation.x = 0.035 + Math.cos(time * 0.18) * 0.022;

          word.letters.forEach(({
            mesh,
            material,
            sideMaterial,
            base,
            origin,
            originRotation,
            delay,
          }) => {
            const letterStart = word.start + delay;
            const progress = smoothstep(letterStart, letterStart + word.duration, time);
            const ease = progress * progress * (3 - 2 * progress);
            mesh.position.lerpVectors(origin, base, ease);
            mesh.position.z += Math.sin(progress * Math.PI) * 0.24;
            mesh.rotation.set(
              originRotation.x * (1 - ease),
              originRotation.y * (1 - ease),
              originRotation.z * (1 - ease),
            );
            const scaleIn = 0.72 + ease * 0.28 + Math.sin(progress * Math.PI) * 0.07;
            mesh.scale.setScalar(scaleIn);

            let opacity = smoothstep(letterStart, letterStart + 0.24, time);
            if (word.fadeStart !== undefined && word.fadeEnd !== undefined) {
              opacity *= 1 - smoothstep(word.fadeStart, word.fadeEnd, time);
            }
            material.opacity = opacity;
            sideMaterial.opacity = opacity;
          });
        };

        const samplePortrait = (image: HTMLImageElement) => {
          const imageWidth = image.naturalWidth || image.width;
          const imageHeight = image.naturalHeight || image.height;
          const mobile = window.matchMedia("(max-width: 600px)").matches;
          const sampleWidth = Math.min(mobile ? 768 : 1024, imageWidth);
          const sampleHeight = Math.max(1, Math.round(sampleWidth * imageHeight / imageWidth));
          const sampleCanvas = document.createElement("canvas");
          const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });
          if (!sampleContext) {
            throw new Error("Canvas pixel sampling is unavailable for the NYSH portrait.");
          }

          sampleCanvas.width = sampleWidth;
          sampleCanvas.height = sampleHeight;
          sampleContext.drawImage(image, 0, 0, sampleWidth, sampleHeight);
          const { data } = sampleContext.getImageData(0, 0, sampleWidth, sampleHeight);
          const luminance = new Float32Array(sampleWidth * sampleHeight);
          for (let index = 0; index < luminance.length; index += 1) {
            const offset = index * 4;
            const x = index % sampleWidth;
            const y = Math.floor(index / sampleWidth);
            const normalizedX = (x / sampleWidth - 0.5) * 2;
            const normalizedY = (y / sampleHeight - 0.5) * 2;
            const radiusSquared = normalizedX * normalizedX + normalizedY * normalizedY;
            const edgeFade = radiusSquared > 0.6724
              ? 1 - smoothstep(0.82, 1.3, Math.sqrt(radiusSquared))
              : 1;
            const sourceLuminance = (
              data[offset] * 0.299 +
              data[offset + 1] * 0.587 +
              data[offset + 2] * 0.114
            ) / 255;
            const contrast = Math.max(0, Math.min(1, (sourceLuminance - 0.14) * 2));
            luminance[index] = contrast * (data[offset + 3] / 255) * edgeFade;
          }

          let candidateCount = 0;
          let totalCandidateCount = 0;
          const getDetail = (pixelIndex: number) => {
            const horizontalDetail = Math.abs(
              luminance[pixelIndex + 1] - luminance[pixelIndex - 1],
            );
            const verticalDetail = Math.abs(
              luminance[pixelIndex + sampleWidth] - luminance[pixelIndex - sampleWidth],
            );
            return Math.min(1, (horizontalDetail + verticalDetail) * 2.5);
          };

          const maxPointCount = mobile ? 18000 : 36000;
          const candidateIndices = new Uint32Array(Math.min(maxPointCount, luminance.length));
          for (let y = 1; y < sampleHeight - 1; y += 1) {
            for (let x = 1; x < sampleWidth - 1; x += 1) {
              const pixelIndex = y * sampleWidth + x;
              const shade = luminance[pixelIndex];
              if (shade < 0.025) continue;

              const localMean = (
                luminance[pixelIndex - 1] +
                luminance[pixelIndex + 1] +
                luminance[pixelIndex - sampleWidth] +
                luminance[pixelIndex + sampleWidth] +
                shade * 4
              ) / 8;
              const threshold = Math.min(0.86, localMean * 0.72 + 0.08);
              const tone = Math.max(0, Math.min(
                1,
                (shade - threshold) / Math.max(0.08, 1 - threshold),
              ));
              const detail = getDetail(pixelIndex);
              const density = Math.min(0.94, 0.015 + Math.pow(tone, 1.4) * 0.68 + detail * 0.78);
              if (random() < density) {
                totalCandidateCount += 1;
                if (candidateCount < maxPointCount) {
                  candidateIndices[candidateCount] = pixelIndex;
                  candidateCount += 1;
                } else {
                  const replacement = Math.floor(random() * totalCandidateCount);
                  if (replacement < maxPointCount) {
                    candidateIndices[replacement] = pixelIndex;
                  }
                }
              }
            }
          }

          if (candidateCount === 0) {
            throw new Error("The NYSH portrait did not produce any visible particle samples.");
          }

          const pointCount = candidateCount;
          const aspect = imageWidth / imageHeight;
          const portraitSize = Math.min(viewport.visibleHeight * 0.68, viewport.visibleWidth * 0.84);
          const target = new Float32Array(pointCount * 3);
          const origins = new Float32Array(pointCount * 3);
          const burstPositions = new Float32Array(pointCount * 3);
          const shades = new Float32Array(pointCount);
          const details = new Float32Array(pointCount);
          const seeds = new Float32Array(pointCount);

          for (let index = 0; index < pointCount; index += 1) {
            const pixelIndex = candidateIndices[index];
            const x = pixelIndex % sampleWidth;
            const y = Math.floor(pixelIndex / sampleWidth);
            const shade = luminance[pixelIndex];
            const detail = getDetail(pixelIndex);
            const offset = index * 3;
            const u = x / (sampleWidth - 1);
            const v = y / (sampleHeight - 1);
            target[offset] = (u - 0.5) * portraitSize * aspect;
            target[offset + 1] = (0.5 - v) * portraitSize + 0.45;
            target[offset + 2] = -0.45 + (random() - 0.5) * 0.2 + detail * 0.08;
            origins[offset] = (random() - 0.5) * 0.12;
            origins[offset + 1] = (random() - 0.5) * 0.12;
            origins[offset + 2] = -0.12 + random() * 0.24;
            const burstAngle = random() * Math.PI * 2;
            const burstRadius = Math.sqrt(random());
            burstPositions[offset] = Math.cos(burstAngle) * burstRadius * viewport.visibleWidth * 0.44;
            burstPositions[offset + 1] =
              Math.sin(burstAngle) * burstRadius * viewport.visibleHeight * 0.38;
            burstPositions[offset + 2] = target[offset + 2] + (random() - 0.5) * 1.5;
            shades[index] = shade;
            details[index] = detail;
            seeds[index] = random();
          }

          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(origins, 3));
          geometry.setAttribute("aBurst", new THREE.BufferAttribute(burstPositions, 3));
          geometry.setAttribute("aTarget", new THREE.BufferAttribute(target, 3));
          geometry.setAttribute("aShade", new THREE.BufferAttribute(shades, 1));
          geometry.setAttribute("aDetail", new THREE.BufferAttribute(details, 1));
          geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

          const uniforms = {
            uTime: { value: 0 },
            uBurst: { value: 0 },
            uGather: { value: 0 },
            uOpacity: { value: 0 },
            uPointSize: { value: mobile ? 1.65 : 1.5 },
            uPixelRatio: { value: renderer?.getPixelRatio() ?? 1 },
          };
          const material = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.NormalBlending,
            toneMapped: false,
            uniforms,
            vertexShader: `
              uniform float uTime;
              uniform float uBurst;
              uniform float uGather;
              uniform float uPointSize;
              uniform float uPixelRatio;
              attribute vec3 aBurst;
              attribute vec3 aTarget;
              attribute float aShade;
              attribute float aDetail;
              attribute float aSeed;
              varying float vShade;
              varying float vDetail;
              varying float vAlpha;
              void main() {
                vec3 point = mix(position, aBurst, uBurst);
                point = mix(point, aTarget, uGather);
                float travel = 1.0 - uGather;
                float arc = sin(uGather * 3.14159265) * 0.22 + (1.0 - uBurst) * 0.12;
                point.x += sin(uTime * 1.2 + aSeed * 35.0) * arc * travel;
                point.y += cos(uTime * 0.95 + aSeed * 29.0) * arc * travel;
                point.z += sin(uTime * 0.8 + aSeed * 31.0) * 0.18 * travel;
                vec4 viewPosition = modelViewMatrix * vec4(point, 1.0);
                gl_Position = projectionMatrix * viewPosition;
                gl_PointSize = uPointSize * (0.92 + aShade * 0.14 - aDetail * 0.3) *
                  uPixelRatio * (18.0 / max(1.0, -viewPosition.z));
                vShade = aShade;
                vDetail = aDetail;
                float shimmer = 0.72 + 0.28 * sin(uTime * 2.6 + aSeed * 80.0);
                vAlpha = clamp((0.07 + smoothstep(0.14, 0.82, aShade) * 0.82 +
                  aDetail * 0.22) * shimmer, 0.0, 1.0);
              }
            `,
            fragmentShader: `
              uniform float uOpacity;
              varying float vShade;
              varying float vDetail;
              varying float vAlpha;
              void main() {
                float radius = length(gl_PointCoord - vec2(0.5));
                float core = 1.0 - smoothstep(0.1, 0.38, radius);
                float halo = (1.0 - smoothstep(0.35, 0.5, radius)) * 0.035;
                float particle = core + halo;
                float brightness = clamp(0.78 + smoothstep(0.08, 0.84, vShade) * 0.22 +
                  vDetail * 0.04, 0.0, 1.0);
                float alpha = clamp(particle * vAlpha * uOpacity, 0.0, 1.0);
                if (alpha < 0.025) discard;
                gl_FragColor = vec4(vec3(brightness), alpha);
              }
            `,
          });
          const points = new THREE.Points(geometry, material);
          points.renderOrder = 5;
          scene?.add(points);
          portraitPoints = points;
          portraitUniforms = uniforms;
          portraitBaseSize = portraitSize;
        };

        const resize = () => {
          if (!renderer || !scene) return;
          updateViewport();
          for (const word of words) {
            word.group.scale.setScalar(Math.min(1, (viewport.visibleWidth * 0.9) / word.width));
          }

          for (let index = 0; index < ambientCount; index += 1) {
            const offset = index * 3;
            ambientPositions[offset] = ambientNormalized[offset] * viewport.visibleWidth * 1.7;
            ambientPositions[offset + 1] = ambientNormalized[offset + 1] * viewport.visibleHeight * 1.35;
          }
          ambientGeometry.attributes.position.needsUpdate = true;

          if (portraitBaseSize) {
            const portraitSize = Math.min(viewport.visibleHeight * 0.68, viewport.visibleWidth * 0.84);
            portraitPoints?.scale.setScalar(portraitSize / portraitBaseSize);
          }
        };
        const observer = new ResizeObserver(resize);
        observer.observe(container);
        disposers.push(() => observer.disconnect());
        resize();

        drawAtTime = (time) => {
          if (cancelled || !renderer || !scene) return;
          updateWord(nysh, time);
          updateWord(community, time);

          const sweep = smoothstep(5.0, 7.45, time);
          rimLight.position.x = -viewport.visibleWidth * 0.55 + sweep * viewport.visibleWidth * 1.1;
          rimLight.position.y = 1.6 + Math.sin(time * 0.55) * 0.55;
          rimLight.intensity = 8 +
            smoothstep(4.8, 5.8, time) * (1 - smoothstep(7.3, 8.1, time)) * 46;
          titleStrip.position.x = -viewport.visibleWidth * 0.38 + sweep * viewport.visibleWidth * 0.76;
          titleStrip.position.y = 1.8 + Math.sin(time * 0.3) * 0.45;
          titleStrip.lookAt(0, 0, 0);
          const titleLight = smoothstep(4.6, 5.3, time) *
            (1 - smoothstep(7.55, 8.15, time));
          const communityLight = smoothstep(8.1, 8.7, time) *
            (1 - smoothstep(10.25, 10.85, time));
          titleStrip.intensity = 1.2 + Math.max(titleLight, communityLight) * 7.5;
          const cameraPush = smoothstep(1.5, 4.9, time);
          camera.position.x = -1.3 + cameraPush * 2.45 + Math.sin(time * 0.16) * 0.16;
          camera.position.y = 0.42 * (1 - cameraPush) + 0.18 * cameraPush +
            Math.cos(time * 0.13) * 0.08;
          camera.position.z = 22 - cameraPush * 4 +
            smoothstep(10.4, 14, time) * 0.8;
          camera.lookAt(0, 0, 0);

          const ignitionBeam = smoothstep(0.16, 0.78, time) * (1 - smoothstep(1.75, 2.5, time));
          const titleSweep = smoothstep(4.6, 5.2, time) *
            (1 - smoothstep(7.3, 8.05, time)) * 0.62;
          const portraitSweep = smoothstep(10.6, 11.4, time) *
            (1 - smoothstep(13.5, 14.3, time)) * 0.48;
          beamUniforms.uTime.value = time;
          beamUniforms.uPower.value = Math.max(ignitionBeam, titleSweep, portraitSweep);

          if (ambientUniforms) {
            ambientUniforms.uTime.value = time;
            ambientUniforms.uIgnition.value =
              smoothstep(0.15, 0.8, time) * (1 - smoothstep(2.2, 3.5, time));
            const titleStatic = smoothstep(7.9, 8.65, time) *
              (1 - smoothstep(10.25, 10.9, time));
            const portraitAfterglow = smoothstep(12.7, 13.4, time) * 0.22;
            ambientUniforms.uStatic.value = Math.max(titleStatic, portraitAfterglow);
          }
          if (communityDissolveUniforms) {
            communityDissolveUniforms.uTime.value = time;
            communityDissolveUniforms.uDissolve.value = smoothstep(10.2, 11.3, time);
          }
          if (portraitUniforms) {
            const burst = smoothstep(10.38, 11.4, time);
            const gather = smoothstep(11.25, 13.35, time);
            portraitUniforms.uTime.value = time;
            portraitUniforms.uBurst.value = burst;
            portraitUniforms.uGather.value = gather;
            portraitUniforms.uOpacity.value = smoothstep(10.2, 10.6, time);
          }

          renderer.render(scene, camera);
        };

        startTimeline();
        const textureLoader = new THREE.TextureLoader();
        portraitTexture = textureLoader.load(
          portraitPath,
          (loadedTexture) => {
            if (cancelled || !scene) {
              loadedTexture.dispose();
              return;
            }
            try {
              const source = loadedTexture.image as HTMLImageElement;
              samplePortrait(source);
              particlePortraitReady = true;
              releasePortraitWait();
            } catch (error) {
              console.error("Unable to process the NYSH intro portrait.", error);
              if (!cancelled) {
                setFallback(true);
                drawAtTime = undefined;
                portraitUnavailable = true;
                releasePortraitWait();
              }
            } finally {
              loadedTexture.dispose();
              if (portraitTexture === loadedTexture) portraitTexture = undefined;
            }
          },
          undefined,
          (error) => {
            console.error("Unable to load the NYSH intro portrait.", error);
            if (!cancelled) {
              setFallback(true);
              drawAtTime = undefined;
              portraitUnavailable = true;
              releasePortraitWait();
            }
          },
        );
      } catch (error) {
        console.error("Unable to initialize the NYSH 3D intro; showing the accessible fallback.", error);
        if (!cancelled) {
          setFallback(true);
          drawAtTime = undefined;
          portraitUnavailable = true;
          releasePortraitWait();
          startTimeline();
        }
      }
    };

    void initialize();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
      for (const dispose of disposers) dispose();
      portraitTexture?.dispose();
      disposeSceneResources?.();
      environmentTarget?.dispose();
      renderer?.dispose();
      renderer?.forceContextLoss();
    };
  }, [run, onComplete, onPortraitWait, onReady]);

  return (
    <div className="nysh-intro__scene" ref={containerRef}>
      <canvas
        className="nysh-intro__webgl"
        ref={canvasRef}
        aria-hidden="true"
        style={{ visibility: fallback ? "hidden" : "visible" }}
      />
      {fallback ? <FallbackStage /> : null}
    </div>
  );
}
