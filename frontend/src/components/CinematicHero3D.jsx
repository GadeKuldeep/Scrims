import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export default function CinematicHero3D() {
  const mountRef = useRef(null);
  const audioRef = useRef(null);

  // UI Interactive States
  const [modelMode, setModelMode] = useState('trophy'); // 'trophy' | 'car'
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [fps, setFps] = useState(60);
  const [cameraView, setCameraView] = useState('cinematic'); // 'cinematic' | 'front' | 'top'

  // Three.js object references for real-time updates
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const trophyGroupRef = useRef(null);
  const carGroupRef = useRef(null);
  const lightsRef = useRef({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Scene, Camera, and WebGL Renderer
    const width = container.clientWidth;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(3.8, 2.4, 5.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.6;

    container.replaceChildren(renderer.domElement);

    // 2. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 10;
    controls.minDistance = 2.5;
    controls.maxPolarAngle = Math.PI / 2 + 0.05;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.6;
    controlsRef.current = controls;

    // 3. STUDIO 4-POINT LIGHTING RIG
    const ambientLight = new THREE.AmbientLight(0xfff7ed, 1.8);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xffeedd, 0x1e1e2d, 2.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 4.2);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const goldFill = new THREE.PointLight(0xf59e0b, 16, 15);
    goldFill.position.set(-4, 3.5, 3.5);
    scene.add(goldFill);

    const cyanRim = new THREE.DirectionalLight(0x38bdf8, 3.2);
    cyanRim.position.set(-5, 4, -4);
    cyanRim.target.position.set(0, 1.5, 0);
    scene.add(cyanRim.target);
    scene.add(cyanRim);

    const pedestalGlow = new THREE.PointLight(0xf97316, 14, 8);
    pedestalGlow.position.set(0, 0.15, 0);
    scene.add(pedestalGlow);

    lightsRef.current = { ambientLight, hemiLight, keyLight, goldFill, cyanRim, pedestalGlow };

    // 4. Ground Stage & Reflective Pedestal Pad
    const groundGeo = new THREE.CircleGeometry(5.5, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x14141d,
      roughness: 0.25,
      metalness: 0.6,
      transparent: true,
      opacity: 0.95
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(10, 20, 0xea580c, 0x27272a);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    const ringGeo1 = new THREE.RingGeometry(2.6, 2.65, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xea580c, side: THREE.DoubleSide });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = -Math.PI / 2;
    ring1.position.y = 0.01;
    scene.add(ring1);

    const ringGeo2 = new THREE.RingGeometry(3.9, 3.94, 64);
    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.01;
    scene.add(ring2);

    // 5. Floating Victory Golden Embers (Rising upward)
    const emberCount = 180;
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberSpeeds = new Float32Array(emberCount);

    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 8;
      emberPos[i * 3 + 1] = Math.random() * 4.5 + 0.1;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 8;
      emberSpeeds[i] = Math.random() * 0.015 + 0.008;
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));

    const emberMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    const embers = new THREE.Points(emberGeo, emberMat);
    scene.add(embers);

    // 6. INDIA SERIES CHAMPIONS TROPHY (black glass monolith + molten gold drape)
    const trophyGroup = new THREE.Group();
    trophyGroupRef.current = trophyGroup;

    // Local reflection map for glass/gold (not applied to the whole scene)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const BX = 0.9, BZ = 1.45, BH = 1.9, BASE = 0.02;
    const TOP_Y = BASE + BH;
    const smooth = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // Materials
    const goldChampionshipMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc233,
      metalness: 1.0,
      roughness: 0.16,
      clearcoat: 0.25,
      clearcoatRoughness: 0.1,
      envMap: envTex,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide
    });
    const blackGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x050506,
      metalness: 0.0,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMap: envTex,
      envMapIntensity: 1.3
    });

    // Black monolith with slanted top
    const bodyGeo = new RoundedBoxGeometry(BX, BH, BZ, 4, 0.025);
    const bp = bodyGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      if (bp.getY(i) > BH / 2 - 0.05) {
        bp.setY(i, bp.getY(i) + 0.14 * (bp.getZ(i) / (BZ / 2)));
      }
    }
    bp.needsUpdate = true;
    const body = new THREE.Mesh(bodyGeo, blackGlassMat);
    body.position.y = BASE + BH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    trophyGroup.add(body);

    // Canvas decals
    const makeTex = (w, h, draw) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    };
    const decalMat = (map) =>
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        metalness: 0.6,
        roughness: 0.28,
        envMap: envTex,
        envMapIntensity: 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });

    // "CHAMPIONS" vertical text (reads bottom -> top) on the +Z face
    const textTex = makeTex(256, 1024, (ctx, w, h) => {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 2);
      const g = ctx.createLinearGradient(-h / 2, 0, h / 2, 0);
      g.addColorStop(0, '#9ca3af');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, '#d1d5db');
      ctx.fillStyle = g;
      ctx.font = 'bold 175px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CHAMPIONS', 0, 0);
    });
    const textPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.275, 1.1), decalMat(textTex));
    textPlane.position.set(-BX / 2 + 0.2, BASE + BH * 0.3, BZ / 2 + 0.003);
    trophyGroup.add(textPlane);

    // Shield emblem on the +X face
    const emblemTex = makeTex(512, 512, (ctx) => {
      ctx.beginPath();
      ctx.moveTo(80, 60);
      ctx.lineTo(150, 60);
      ctx.lineTo(170, 100);
      ctx.lineTo(342, 100);
      ctx.lineTo(362, 60);
      ctx.lineTo(432, 60);
      ctx.lineTo(432, 300);
      ctx.quadraticCurveTo(432, 400, 256, 480);
      ctx.quadraticCurveTo(80, 400, 80, 300);
      ctx.closePath();
      ctx.fillStyle = 'rgba(12,12,14,0.92)';
      ctx.fill();
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.save();
      ctx.translate(256, 270);
      ctx.scale(0.86, 0.86);
      ctx.translate(-256, -270);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#f3f4f6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 118px Impact, "Arial Black", sans-serif';
      ctx.fillText('INDIA', 256, 215);
      ctx.fillText('SERIES', 256, 320);
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.fillText('2021', 256, 410);
    });
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), decalMat(emblemTex));
    emblem.rotation.y = Math.PI / 2;
    emblem.position.set(BX / 2 + 0.003, BASE + BH * 0.38, -0.1);
    trophyGroup.add(emblem);

    // Molten gold "jersey" drape: squircle footprint, folds, uneven dripping hem
    const NECK_Y = TOP_Y + 0.75;
    const drapeGeo = new THREE.CylinderGeometry(1, 1, 1, 160, 60, true);
    const dp = drapeGeo.attributes.position;
    const ax = BX / 2 + 0.018;
    const az = BZ / 2 + 0.018;
    const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.5);
    for (let i = 0; i < dp.count; i++) {
      const th = Math.atan2(dp.getZ(i), dp.getX(i));
      const t = 0.5 - dp.getY(i); // 0 = neck, 1 = hem
      const c = sq(Math.cos(th));
      const s = sq(Math.sin(th));
      const drip = Math.pow(
        Math.max(0, Math.sin(th * 7 + 0.6) * 0.6 + Math.sin(th * 13 + 2.1) * 0.4),
        1.6
      );
      const hemY = TOP_Y + 0.14 * s - 0.38 * drip;
      const y = NECK_Y + (hemY - NECK_Y) * t;
      const rf = 0.42 + 0.58 * smooth(0, 0.38, t); // shoulders flare out
      const fold =
        1 + (0.045 * Math.sin(th * 18 + 1.3) + 0.02 * Math.sin(th * 41)) * smooth(0.08, 0.5, t);
      dp.setXYZ(i, c * ax * rf * fold, y, s * az * rf * fold);
    }
    drapeGeo.computeVertexNormals();
    const drape = new THREE.Mesh(drapeGeo, goldChampionshipMat);
    drape.castShadow = true;
    trophyGroup.add(drape);

    // Ribbed gold cap on top
    const capPts = [
      [0.26, 0], [0.26, 0.05], [0.2, 0.07], [0.23, 0.12], [0.23, 0.19], [0.18, 0.21],
      [0.21, 0.27], [0.21, 0.33], [0.16, 0.36], [0.09, 0.39], [0.01, 0.4]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const cap = new THREE.Mesh(new THREE.LatheGeometry(capPts, 48), goldChampionshipMat);
    cap.scale.set(0.9, 1, 1.25);
    cap.position.y = NECK_Y - 0.04;
    cap.castShadow = true;
    trophyGroup.add(cap);

    // Kept so the animation loop still works (hidden for realism)
    const coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.01, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    coreMesh.visible = false;
    const haloMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.02, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    haloMesh.visible = false;
    const orbitRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.02, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0xea580c })
    );
    orbitRing1.visible = false;
    const orbitRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.018, 16, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    orbitRing2.visible = false;
    trophyGroup.add(coreMesh, haloMesh, orbitRing1, orbitRing2);

    scene.add(trophyGroup);

    // 7. Mode B: GLTF Vehicle Model
    const carGroup = new THREE.Group();
    carGroupRef.current = carGroup;
    carGroup.visible = false;
    scene.add(carGroup);

    const gltfLoader = new GLTFLoader();
    gltfLoader.load(
      '/model/ferrari_laferrari_Black.glb',
      (gltf) => {
        const car = gltf.scene;
        car.scale.set(1.4, 1.4, 1.4);
        car.position.set(0, 0, 0);
        car.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        carGroup.add(car);
      },
      undefined,
      (err) => {
        console.warn('GLTF fallback notice:', err.message);
      }
    );

    // 8. Animation & Render Loop
    let lastTime = performance.now();
    let frameCount = 0;
    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Animate floating embers rising upward
      const positions = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        positions[i * 3 + 1] += emberSpeeds[i];
        if (positions[i * 3 + 1] > 4.5) {
          positions[i * 3 + 1] = 0.1;
          positions[i * 3] = (Math.random() - 0.5) * 8;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
        }
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Animate Trophy kinetic rings and floating core
      if (trophyGroupRef.current && trophyGroupRef.current.visible) {
        orbitRing1.rotation.z = elapsedTime * 0.75;
        orbitRing2.rotation.z = -elapsedTime * 0.55;
        haloMesh.rotation.z = elapsedTime * 0.4;
        coreMesh.rotation.y = elapsedTime * 1.5;
        coreMesh.rotation.x = elapsedTime * 0.8;
        coreMesh.position.y = 2.05 + Math.sin(elapsedTime * 2.2) * 0.05;
      }

      // Rotate telemetry floor rings
      ring1.rotation.z = elapsedTime * 0.2;
      ring2.rotation.z = -elapsedTime * 0.15;

      // Calculate FPS
      frameCount++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastTime)));
        frameCount = 0;
        lastTime = now;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // 9. Resize Handling
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  // Handle Model Switching (Trophy vs Supercar)
  useEffect(() => {
    if (trophyGroupRef.current && carGroupRef.current) {
      if (modelMode === 'trophy') {
        trophyGroupRef.current.visible = true;
        carGroupRef.current.visible = false;
        if (cameraRef.current) {
          cameraRef.current.position.set(3.8, 2.4, 5.2);
        }
      } else {
        trophyGroupRef.current.visible = false;
        carGroupRef.current.visible = true;
        if (cameraRef.current) {
          cameraRef.current.position.set(4.5, 2, 4.5);
        }
      }
    }
  }, [modelMode]);

  // Handle Auto Rotation toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Handle Camera Presets
  const setPresetView = (view) => {
    setCameraView(view);
    if (!cameraRef.current || !controlsRef.current) return;
    const camera = cameraRef.current;

    if (view === 'cinematic') {
      camera.position.set(3.8, 2.4, 5.2);
    } else if (view === 'front') {
      camera.position.set(0, 1.9, 5.5);
    } else if (view === 'top') {
      camera.position.set(0.1, 6.8, 1.5);
    }
    controlsRef.current.target.set(0, 1.4, 0);
  };

  // Audio Playback Handler
  const toggleAudio = () => {
    if (!audioRef.current) return;
    if (isAudioPlaying) {
      audioRef.current.pause();
      setIsAudioPlaying(false);
    } else {
      audioRef.current.volume = 0.4;
      audioRef.current
        .play()
        .then(() => {
          setIsAudioPlaying(true);
        })
        .catch((e) => console.log('Audio autoplay prevented:', e));
    }
  };

  return (
    <div className="relative w-full h-[480px] md:h-[560px] rounded-3xl bg-gradient-to-b from-surface-container-low/90 via-surface-container-lowest to-surface-container-lowest border border-outline-variant/30 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)] group">
      {/* Dynamic Ambient Glow Behind Trophy */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] bg-gradient-to-tr from-primary/20 via-amber-500/15 to-transparent rounded-full blur-[80px] pointer-events-none -z-0"></div>

      {/* 3D WebGL Mounting Canvas */}
      <div ref={mountRef} className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Background Audio SFX Element */}
      <audio ref={audioRef} loop src="/sound/LaFerrari-Sound.mp3" />

      {/* TOP HUD: Sector Callout & Live Telemetry */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
        <div className="flex items-center gap-2 py-1.5 px-3.5 rounded-full bg-surface-container-lowest/85 backdrop-blur-xl border border-outline-variant/40 shadow-xl">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
          <span className="font-label-badge text-label-badge uppercase tracking-wider text-on-surface font-bold">
            CHAMPIONSHIP ARENA // {modelMode.toUpperCase()}
          </span>
          <span className="text-[10px] text-amber-400 font-mono ml-1 font-bold">
            [{fps} FPS]
          </span>
        </div>

        {/* Tactical Status Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/85 backdrop-blur-xl border border-outline-variant/40 text-[11px] font-mono text-on-surface-variant shadow-xl">
          <span className="text-emerald-400 font-semibold">● 24K GOLD RIG</span>
          <span>•</span>
          <span className="text-on-surface">STUDIO LIGHTING</span>
        </div>
      </div>

      {/* BOTTOM-LEFT: Model & Camera Selectors */}
      <div className="absolute bottom-4 left-4 flex flex-col gap-2 z-20">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface-container-lowest/90 backdrop-blur-xl border border-outline-variant/40 shadow-2xl">
          <button
            onClick={() => setModelMode('trophy')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase flex items-center gap-1.5 transition-all ${modelMode === 'trophy'
                ? 'bg-gradient-to-r from-amber-500 to-primary text-black font-extrabold shadow-lg shadow-amber-500/25'
                : 'text-on-surface-variant hover:text-on-surface'
              }`}
          >
            <span className="material-symbols-outlined text-[15px]">emoji_events</span>
            Gold Trophy
          </button>
          <button
            onClick={() => setModelMode('car')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase flex items-center gap-1.5 transition-all ${modelMode === 'car'
                ? 'bg-gradient-to-r from-amber-500 to-primary text-black font-extrabold shadow-lg shadow-amber-500/25'
                : 'text-on-surface-variant hover:text-on-surface'
              }`}
          >
            <span className="material-symbols-outlined text-[15px]">speed</span>
            Apex Hypercar
          </button>
        </div>

        {/* Camera Preset View Pills */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-lowest/85 backdrop-blur-xl border border-outline-variant/30 text-[11px] font-label-badge font-bold">
          <span className="text-[10px] text-on-surface-variant uppercase px-1.5">ANGLE:</span>
          {['cinematic', 'front', 'top'].map((preset) => (
            <button
              key={preset}
              onClick={() => setPresetView(preset)}
              className={`px-2.5 py-0.5 rounded-lg uppercase text-[10px] font-bold transition-all ${cameraView === preset
                  ? 'bg-surface-container-high text-primary border border-primary/50'
                  : 'text-on-surface-variant hover:text-on-surface'
                }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* BOTTOM-RIGHT: Audio & Orbit Toggle Controls */}
      <div className="absolute bottom-4 right-4 flex items-center gap-2 z-20">
        <button
          onClick={() => setAutoRotate(!autoRotate)}
          title="Toggle Auto-Rotation"
          className={`p-2.5 rounded-2xl backdrop-blur-xl border shadow-xl transition-all flex items-center justify-center ${autoRotate
              ? 'bg-primary/20 border-primary text-primary'
              : 'bg-surface-container-lowest/90 border-outline-variant/40 text-on-surface-variant'
            }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {autoRotate ? 'sync' : 'sync_disabled'}
          </span>
        </button>

        <button
          onClick={toggleAudio}
          title={isAudioPlaying ? 'Mute SFX' : 'Play Arena SFX'}
          className={`px-3 py-2 rounded-2xl backdrop-blur-xl border shadow-xl transition-all flex items-center gap-1.5 text-xs font-bold ${isAudioPlaying
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 animate-pulse'
              : 'bg-surface-container-lowest/90 border-outline-variant/40 text-on-surface-variant hover:text-on-surface'
            }`}
        >
          <span className="material-symbols-outlined text-[16px]">
            {isAudioPlaying ? 'volume_up' : 'volume_off'}
          </span>
          <span>{isAudioPlaying ? 'ARENA AUDIO' : 'AUDIO SFX'}</span>
        </button>
      </div>

      {/* Interactive Drag Hint */}
      <div className="absolute top-1/2 left-4 -translate-y-1/2 hidden xl:flex flex-col gap-1 p-2 rounded-xl bg-surface-container-lowest/70 backdrop-blur-md border border-outline-variant/20 text-[10px] text-on-surface-variant pointer-events-none">
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[14px] text-amber-400">360</span>
          DRAG TO ROTATE
        </span>
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[14px] text-amber-400">pinch</span>
          SCROLL TO ZOOM
        </span>
      </div>

      {/* Sleek Corner Accents */}
      <div className="absolute top-3 left-3 w-3 h-3 border-t-2 border-l-2 border-amber-400/70 pointer-events-none"></div>
      <div className="absolute top-3 right-3 w-3 h-3 border-t-2 border-r-2 border-amber-400/70 pointer-events-none"></div>
      <div className="absolute bottom-3 left-3 w-3 h-3 border-b-2 border-l-2 border-amber-400/70 pointer-events-none"></div>
      <div className="absolute bottom-3 right-3 w-3 h-3 border-b-2 border-r-2 border-amber-400/70 pointer-events-none"></div>
    </div>
  );
}