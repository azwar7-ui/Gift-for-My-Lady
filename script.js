/* Poly Heart model by Quaternius [CC0] (https://creativecommons.org/publicdomain/zero/1.0/) via Poly Pizza (https://poly.pizza/m/1yCRUwFnwX)
 */

import * as THREE from "https://cdn.skypack.dev/three@0.135.0";
import { gsap } from "https://cdn.skypack.dev/gsap@3.8.0";
import { GLTFLoader } from "https://cdn.skypack.dev/three@0.135.0/examples/jsm/loaders/GLTFLoader";
class World {
  constructor({
    canvas,
    width,
    height,
    cameraPosition,
    fieldOfView = 75,
    nearPlane = 0.1,
    farPlane = 100 }) {

    this.width = width || window.innerWidth;
    this.height = height || window.innerHeight;
    this.aspectRatio = this.width / this.height;
    this.isMobile = this.width < 768 || this.aspectRatio < 0.75;

    // The particle heart's actual world-space extent (measured from the
    // vertex shader's parametric formula), with ~20% breathing room.
    this.heartExtent = { halfWidth: 2.6, halfHeight: 3.4 };

    this.fieldOfView = fieldOfView; // keep one FOV for every device — no fisheye
    // Desktop-tuned "breathing" camera range — the animation zooms between
    // these two distances. Kept as-is for landscape/desktop.
    const baseCMin = 1.75;
    const baseCMax = 6.5;
    const baseSway = 2;

    this.parameters = {
      count: this.isMobile ? 800 : 1500,
      snowCount: this.isMobile ? 320 : 550,
      max: 12.5 * Math.PI,
      a: baseSway,
      cMin: baseCMin,
      cMax: baseCMax
    };

    this.textureLoader = new THREE.TextureLoader();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16000a);
    this.clock = new THREE.Clock();
    this.time = { current: 0, frequency: 0.0005 };
    this.angle = { x: 0, z: 0 };
    this.camera = new THREE.PerspectiveCamera(
      this.fieldOfView,
      this.aspectRatio,
      nearPlane,
      farPlane);

    this.applyFraming(baseCMin, baseCMax, baseSway);
    this.camera.position.set(cameraPosition.x, cameraPosition.y, this.parameters.cMax);

    this.scene.add(this.camera);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true
    });

    this.pixelRatio = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.addToScene();

    this.render();
    this.listenToResize();
    this.listenToPointerMove();
  }
  // Given the current aspect ratio, work out the minimum camera distance
  // that keeps the whole heart (width AND height) inside the frame, then
  // scale the desktop-tuned breathing range (cMin/cMax/sway) up only as
  // much as needed. On wide/landscape screens this never kicks in and the
  // original desktop framing is untouched.
  applyFraming(baseCMin, baseCMax, baseSway) {
    const halfVFov = (this.fieldOfView * Math.PI / 180) / 2;
    const tanHalfV = Math.tan(halfVFov);

    const zForHeight = this.heartExtent.halfHeight / tanHalfV;
    const zForWidth = this.heartExtent.halfWidth / (this.aspectRatio * tanHalfV);
    const required = Math.max(zForHeight, zForWidth) * 1.15;

    const scale = Math.max(1, required / baseCMax);
    this.parameters.cMax = baseCMax * scale;
    // Scale the close-up point more gently than the far point, so the
    // sparkly close-in moment stays intact instead of vanishing.
    this.parameters.cMin = baseCMin * Math.sqrt(scale);
    // Reduce the horizontal camera sway on narrow screens — a big sway on
    // a narrow frame is what was swinging the heart's lobes off-screen.
    this.parameters.a = baseSway * Math.min(1, this.aspectRatio / 1.7);
  }
  start() { }
  render() {
    this.renderer.render(this.scene, this.camera);
    this.composer && this.composer.render();
  }
  loop() {
    this.time.elapsed = this.clock.getElapsedTime();
    this.time.delta = Math.min(
      60,
      (this.time.current - this.time.elapsed) * 1000);

    this.angle.x += this.time.delta * 0.001 * 0.63;
    this.angle.z += this.time.delta * 0.001 * 0.39;
    this.camera.position.x = Math.sin(this.angle.x) * this.parameters.a;
    this.camera.position.z = Math.min(
      Math.max(Math.cos(this.angle.z) * this.parameters.cMax, this.parameters.cMin),
      this.parameters.cMax);

    this.camera.lookAt(this.scene.position);
    if (this.heartMaterial) {
      this.heartMaterial.uniforms.uTime.value +=
        this.time.delta * this.time.frequency;
    }
    if (this.model) {
      this.model.rotation.y -= 0.0005 * this.time.delta;
    }
    if (this.snowMaterial) {
      this.snowMaterial.uniforms.uTime.value += this.time.delta * 0.0004;
    }
    this.render();

    this.time.current = this.time.elapsed;
    requestAnimationFrame(this.loop.bind(this));
  }
  listenToResize() {
    window.addEventListener("resize", () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.aspectRatio = this.width / this.height;
      this.isMobile = this.width < 768 || this.aspectRatio < 0.75;

      // Re-derive the safe camera range for the new aspect ratio (handles
      // phone rotation and desktop window resizing alike).
      this.applyFraming(1.75, 6.5, 2);

      this.camera.aspect = this.aspectRatio;
      this.camera.updateProjectionMatrix();

      this.pixelRatio = Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height);
    });
  }
  listenToPointerMove() {
    // Mouse parallax on desktop, touch-drag parallax on mobile/tablet.
    const applyParallax = (x, y) => {
      gsap.to(this.camera.position, {
        x: gsap.utils.mapRange(0, this.width, 0.2, -0.2, x),
        y: gsap.utils.mapRange(0, this.height, 0.2, -0.2, -y)
      });
    };

    window.addEventListener("mousemove", e => {
      applyParallax(e.clientX, e.clientY);
    });

    window.addEventListener("touchmove", e => {
      if (!e.touches || !e.touches.length) return;
      applyParallax(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
  }
  addHeart() {
    this.heartMaterial = new THREE.ShaderMaterial({
      fragmentShader: document.getElementById("fragmentShader").textContent,
      vertexShader: document.getElementById("vertexShader").textContent,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 0.2 },
        uTex: {
          value: new THREE.TextureLoader().load(
            "https://assets.codepen.io/74321/heart.png")
        }
      },



      depthWrite: false,
      blending: THREE.AdditiveBlending,
      transparent: true
    });

    const count = this.parameters.count;
    const scales = new Float32Array(count * 1);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const randoms = new Float32Array(count);
    const randoms1 = new Float32Array(count);
    const colorChoices = [
      "white",
      "red",
      "pink",
      "crimson",
      "hotpink",
      "green"];


    const squareGeometry = new THREE.PlaneGeometry(1, 1);
    this.instancedGeometry = new THREE.InstancedBufferGeometry();
    Object.keys(squareGeometry.attributes).forEach(attr => {
      this.instancedGeometry.attributes[attr] = squareGeometry.attributes[attr];
    });
    this.instancedGeometry.index = squareGeometry.index;
    this.instancedGeometry.maxInstancedCount = count;

    for (let i = 0; i < count; i++) {
      const phi = Math.random() * Math.PI * 2;
      const i3 = 3 * i;
      randoms[i] = Math.random();
      randoms1[i] = Math.random();
      scales[i] = Math.random() * 0.35;
      const colorIndex = Math.floor(Math.random() * colorChoices.length);
      const color = new THREE.Color(colorChoices[colorIndex]);
      colors[i3 + 0] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
      speeds[i] = Math.random() * this.parameters.max;
    }
    this.instancedGeometry.setAttribute(
      "random",
      new THREE.InstancedBufferAttribute(randoms, 1, false));

    this.instancedGeometry.setAttribute(
      "random1",
      new THREE.InstancedBufferAttribute(randoms1, 1, false));

    this.instancedGeometry.setAttribute(
      "aScale",
      new THREE.InstancedBufferAttribute(scales, 1, false));

    this.instancedGeometry.setAttribute(
      "aSpeed",
      new THREE.InstancedBufferAttribute(speeds, 1, false));

    this.instancedGeometry.setAttribute(
      "aColor",
      new THREE.InstancedBufferAttribute(colors, 3, false));

    this.heart = new THREE.Mesh(this.instancedGeometry, this.heartMaterial);
    this.scene.add(this.heart);
  }
  addToScene() {
    this.addModel();
    this.addHeart();
    this.addSnow();
  }
  async addModel() {
    this.model = await this.loadObj(
      "https://assets.codepen.io/74321/heart.glb");

    const targetScale = this.isMobile ? 0.28 : 0.35;
    this.model.scale.set(0.01, 0.01, 0.01);
    this.model.material = new THREE.MeshMatcapMaterial({
      matcap: this.textureLoader.load(
        "https://assets.codepen.io/74321/3.png",
        () => {
          gsap.to(this.model.scale, {
            x: targetScale,
            y: targetScale,
            z: targetScale,
            duration: 1.5,
            ease: "Elastic.easeOut"
          });

        }),

      color: "#ff89aC"
    });

    this.scene.add(this.model);
  }
  loadObj(path) {
    const loader = new GLTFLoader();
    return new Promise(resolve => {
      loader.load(
        path,
        response => {
          resolve(response.scene.children[0]);
        },
        xhr => { },
        err => {
          console.log(err);
        });

    });
  }
  addSnow() {
    this.snowMaterial = new THREE.ShaderMaterial({
      fragmentShader: document.getElementById("fragmentShader1").textContent,
      vertexShader: document.getElementById("vertexShader1").textContent,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 0.3 },
        uTex: {
          value: new THREE.TextureLoader().load(
            "https://assets.codepen.io/74321/heart.png")
        }
      },



      depthWrite: false,
      blending: THREE.AdditiveBlending,
      transparent: true
    });

    const count = this.parameters.snowCount;
    const scales = new Float32Array(count * 1);
    const colors = new Float32Array(count * 3);
    const phis = new Float32Array(count);
    const randoms = new Float32Array(count);
    const randoms1 = new Float32Array(count);
    const colorChoices = ["red", "pink", "hotpink", "green"];

    const squareGeometry = new THREE.PlaneGeometry(1, 1);
    this.instancedGeometry = new THREE.InstancedBufferGeometry();
    Object.keys(squareGeometry.attributes).forEach(attr => {
      this.instancedGeometry.attributes[attr] = squareGeometry.attributes[attr];
    });
    this.instancedGeometry.index = squareGeometry.index;
    this.instancedGeometry.maxInstancedCount = count;

    for (let i = 0; i < count; i++) {
      const phi = (Math.random() - 0.5) * 10;
      const i3 = 3 * i;
      phis[i] = phi;
      randoms[i] = Math.random();
      randoms1[i] = Math.random();
      scales[i] = Math.random() * 0.35;
      const colorIndex = Math.floor(Math.random() * colorChoices.length);
      const color = new THREE.Color(colorChoices[colorIndex]);
      colors[i3 + 0] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }
    this.instancedGeometry.setAttribute(
      "phi",
      new THREE.InstancedBufferAttribute(phis, 1, false));

    this.instancedGeometry.setAttribute(
      "random",
      new THREE.InstancedBufferAttribute(randoms, 1, false));

    this.instancedGeometry.setAttribute(
      "random1",
      new THREE.InstancedBufferAttribute(randoms1, 1, false));

    this.instancedGeometry.setAttribute(
      "aScale",
      new THREE.InstancedBufferAttribute(scales, 1, false));

    this.instancedGeometry.setAttribute(
      "aColor",
      new THREE.InstancedBufferAttribute(colors, 3, false));

    this.snow = new THREE.Mesh(this.instancedGeometry, this.snowMaterial);
    this.scene.add(this.snow);
  }
}


const world = new World({
  canvas: document.querySelector("canvas.webgl"),
  cameraPosition: { x: 0, y: 0, z: 4.5 }
});


world.loop();
