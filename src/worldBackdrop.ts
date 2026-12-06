import * as THREE from 'three';

export interface WorldBackdrop {
  clouds: THREE.Group[];
  skyMat: THREE.ShaderMaterial;
  setWeatherSky: (weather: 'cerah' | 'mendung' | 'hujan') => void;
}

/**
 * Builds a seamless rolling countryside around the farmstead so the world feels
 * full and grounded rather than a floating island.
 */
export function buildWorldBackdrop(scene: THREE.Scene): WorldBackdrop {
  const group = new THREE.Group();
  group.name = 'WorldBackdrop';
  scene.add(group);

  // 1. Gradient Sky Dome
  const skyGeo = new THREE.SphereGeometry(65, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x4b8ad6) },
      bottomColor: { value: new THREE.Color(0xcce7f8) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.4 + 0.15, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.75)), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Expansive Rolling Valley Terrain surrounding the farmstead
  // Farmstead grass top is around y=0.02 inside [-3.9..4.6] x [-4.3..2.6]
  const terrainGeo = new THREE.PlaneGeometry(110, 110, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Distance outside farmstead box (centered near x=0.35, z=-0.85)
    const dx = Math.max(0, Math.abs(x - 0.35) - 4.4);
    const dz = Math.max(0, Math.abs(z + 0.85) - 3.6);
    const distOut = Math.hypot(dx, dz);

    let y = -0.025;
    if (distOut > 0.2) {
      const hillFactor = Math.min(1, (distOut - 0.2) / 14);
      const wave =
        Math.sin(x * 0.16) * Math.cos(z * 0.15) * 1.3 +
        Math.sin(x * 0.07 + 1.2) * 1.6;
      const rimRise = Math.max(0, (distOut - 10) * 0.22);
      y = -0.025 + hillFactor * Math.max(-0.15, wave * 0.55) + rimRise;
    }
    posAttr.setY(i, y);
  }
  terrainGeo.computeVertexNormals();

  const valleyMat = new THREE.MeshStandardMaterial({
    color: 0x3b8a36,
    roughness: 0.92,
    metalness: 0.0,
  });
  const valleyMesh = new THREE.Mesh(terrainGeo, valleyMat);
  valleyMesh.receiveShadow = true;
  group.add(valleyMesh);

  // 3. Dirt Village Road extending from the front of the farmstead into the valley
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x9c764e,
    roughness: 0.95,
  });
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const rx = -1.2 - t * 2.2 + Math.sin(t * 2.5) * 0.5;
    const rz = 2.6 + t * 14.0;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.04, 14), roadMat);
    seg.position.set(rx, -0.01, rz);
    seg.scale.set(1.15, 1, 1.45);
    seg.receiveShadow = true;
    group.add(seg);
  }

  // 4. Tranquil Farm Pond to the front-right valley
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.85, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x7b8085, roughness: 0.9 })
  );
  pondRim.position.set(6.4, -0.04, 2.2);
  pondRim.scale.set(1.2, 1, 0.9);
  pondRim.receiveShadow = true;
  group.add(pondRim);

  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(1.52, 1.52, 0.13, 24),
    new THREE.MeshStandardMaterial({
      color: 0x2f95d4,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  pondWater.position.set(6.4, -0.02, 2.2);
  pondWater.scale.set(1.2, 1, 0.9);
  group.add(pondWater);

  // 5. Outer Stylized Trees, Bushes & Rocks framing the valley
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x2d7a2d, roughness: 0.82 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x4aa13b, roughness: 0.8 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x858a91, roughness: 0.9 });

  const treeSpots: Array<[number, number, number]> = [
    [-6.5, -5.8, 1.2],
    [-8.2, -1.5, 1.05],
    [-6.8, 3.8, 1.15],
    [-4.8, 6.4, 0.95],
    [6.6, -5.4, 1.25],
    [8.4, -1.2, 1.1],
    [8.2, 4.8, 1.0],
    [3.8, 6.8, 1.05],
    [-1.5, -7.2, 1.3],
    [2.6, -7.4, 1.15],
    [-11.0, -7.5, 1.5],
    [11.5, -7.0, 1.4],
    [12.0, 2.5, 1.35],
    [-11.2, 5.5, 1.4],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.18, 1.2, 10);
  const canopyGeo = new THREE.IcosahedronGeometry(0.68, 1);

  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, sc] = treeSpots[i];
    const tree = new THREE.Group();
    tree.position.set(tx, -0.02, tz);
    tree.scale.setScalar(sc);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const c1 = new THREE.Mesh(canopyGeo, i % 2 === 0 ? leafDarkMat : leafLightMat);
    c1.position.set(0, 1.52, 0);
    c1.scale.set(1.05, 0.88, 1.05);
    c1.castShadow = true;
    tree.add(c1);

    const c2 = new THREE.Mesh(canopyGeo, i % 2 === 0 ? leafLightMat : leafDarkMat);
    c2.position.set(0.28, 1.28, -0.18);
    c2.scale.setScalar(0.68);
    c2.castShadow = true;
    tree.add(c2);

    const c3 = new THREE.Mesh(canopyGeo, leafDarkMat);
    c3.position.set(-0.24, 1.34, 0.22);
    c3.scale.setScalar(0.65);
    c3.castShadow = true;
    tree.add(c3);

    group.add(tree);
  }

  // Stylized Valley Rocks
  const rockGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const rockSpots: Array<[number, number, number]> = [
    [5.1, 1.5, 0.9],
    [5.4, 3.1, 0.65],
    [-5.4, 1.8, 0.85],
    [-5.1, -3.5, 1.1],
    [6.1, -3.8, 1.0],
  ];
  for (const [rx, rz, sc] of rockSpots) {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(rx, 0.08, rz);
    rock.scale.set(sc * 1.2, sc * 0.7, sc);
    rock.rotation.y = rx * 1.3;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // 6. Distant Layered Hills around Horizon
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b7d4e, roughness: 0.95 });
  const hillFarMat = new THREE.MeshStandardMaterial({ color: 0x568b7c, roughness: 0.95 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = 24 + (i % 3) * 5;
    const radius = 5.5 + (i % 4) * 2.2;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12),
      i % 2 === 0 ? hillMat : hillFarMat
    );
    hill.position.set(Math.cos(a) * dist, -radius * 0.45, Math.sin(a) * dist);
    hill.scale.set(1.5, 0.72, 1.3);
    group.add(hill);
  }

  // 7. Fluffy Stylized Clouds
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
  });
  const cloudGeo = new THREE.SphereGeometry(0.85, 12, 10);

  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.0],
      [-0.75, -0.1, 0.1, 0.72],
      [0.8, -0.08, -0.1, 0.76],
      [0.25, 0.28, 0.15, 0.65],
    ];
    for (const [px, py, pz, s] of puffs) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(s * 1.2, s * 0.78, s);
      cg.add(m);
    }
    cg.position.set(-22 + i * 5.8, 7.5 + (i % 3) * 1.4, -14 - (i % 4) * 3.5);
    cg.scale.setScalar(0.9 + (i % 3) * 0.35);
    group.add(cg);
    clouds.push(cg);
  }

  const setWeatherSky = (weather: 'cerah' | 'mendung' | 'hujan') => {
    if (weather === 'cerah') {
      skyMat.uniforms.topColor.value.setHex(0x4b8ad6);
      skyMat.uniforms.bottomColor.value.setHex(0xcce7f8);
      cloudMat.color.setHex(0xffffff);
    } else if (weather === 'mendung') {
      skyMat.uniforms.topColor.value.setHex(0x6b7f96);
      skyMat.uniforms.bottomColor.value.setHex(0xb8c6d4);
      cloudMat.color.setHex(0xe2e8f0);
    } else {
      skyMat.uniforms.topColor.value.setHex(0x445569);
      skyMat.uniforms.bottomColor.value.setHex(0x7c8e9e);
      cloudMat.color.setHex(0x94a3b8);
    }
  };

  return { clouds, skyMat, setWeatherSky };
}
