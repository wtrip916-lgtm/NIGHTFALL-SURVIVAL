import * as THREE from "three";

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/* =========================================
   NIGHTFALL: SURVIVAL
   NIGHTCODER STUDIOS
   CINEMATIC BUILD
========================================= */

const $ = id => document.getElementById(id);

const mainMenu = $("mainMenu");
const startBtn = $("startBtn");
const pauseMenu = $("pauseMenu");
const resumeBtn = $("resumeBtn");
const gameHUD = $("gameHUD");

const healthText = $("healthText");
const healthBar = $("healthBar");
const staminaText = $("staminaText");
const staminaBar = $("staminaBar");
const message = $("message");
const notification = $("notification");

/* CONFIG */

const CONFIG = {
    walkSpeed: 5,
    sprintSpeed: 8.5,
    maxHealth: 100,
    maxStamina: 100,
    gravity: 20,
    jumpPower: 7,
    monsterDetection: 23,
    monsterSpeed: 3.5,
    monsterChaseSpeed: 5,
    flashlightIntensity: 170,
    flashlightDistance: 70
};

let health = 100;
let stamina = 100;

let started = false;
let paused = false;
let gameOver = false;
let flashlightEnabled = true;

let velocityY = 0;
let grounded = true;
let yaw = 0;
let pitch = 0;

let enemyDamageCooldown = 0;
let notificationTimeout;
let battery = 100;

const keys = {};
const clock = new THREE.Clock();

/* SCENE */

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x080d14);

scene.fog = new THREE.FogExp2(
    0x111923,
    0.012
);

/* CAMERA */

const camera = new THREE.PerspectiveCamera(
    78,
    innerWidth / innerHeight,
    0.1,
    300
);

camera.position.set(0, 1.7, 24);

/* RENDERER */

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);

renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.5)
);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

renderer.domElement.id = "gameCanvas";

document.body.appendChild(renderer.domElement);

/* LIGHTING */

const ambient = new THREE.HemisphereLight(
    0x9cb7d4,
    0x16191e,
    0.7
);

scene.add(ambient);

const moon = new THREE.DirectionalLight(
    0x9bbce0,
    1.8
);

moon.position.set(-35, 55, 20);
moon.castShadow = true;

moon.shadow.mapSize.set(2048, 2048);

moon.shadow.camera.left = -70;
moon.shadow.camera.right = 70;
moon.shadow.camera.top = 70;
moon.shadow.camera.bottom = -70;

scene.add(moon);

/* FLASHLIGHT */

const flashlight = new THREE.SpotLight(
    0xe6f5ff,
    CONFIG.flashlightIntensity,
    CONFIG.flashlightDistance,
    Math.PI / 7,
    0.45,
    1.1
);

flashlight.castShadow = true;

flashlight.shadow.mapSize.set(1024, 1024);

const flashlightTarget = new THREE.Object3D();

scene.add(flashlightTarget);
scene.add(camera);

camera.add(flashlight);
flashlight.target = flashlightTarget;

const flashlightFill = new THREE.SpotLight(
    0x91caff,
    30,
    38,
    Math.PI / 5,
    0.8,
    1.5
);

camera.add(flashlightFill);

const fillTarget = new THREE.Object3D();

scene.add(fillTarget);
flashlightFill.target = fillTarget;

/* MATERIALS */

function material(color, roughness = 0.85, metalness = 0) {

    return new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness
    });
}

const concrete = material(0x565b60);
const darkConcrete = material(0x292f35);
const roadMaterial = material(0x171d22, 0.35);
const metal = material(0x303b43, 0.45, 0.7);

/* GROUND */

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 220),
    material(0x292f35)
);

ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;

scene.add(ground);

/* ROAD */

const road = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 180),
    roadMaterial
);

road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.025, -35);

scene.add(road);

/* ROAD MARKINGS */

const lineMaterial = new THREE.MeshBasicMaterial({
    color: 0x65645b
});

for (let z = 35; z > -110; z -= 12) {

    const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.12, 5),
        lineMaterial
    );

    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.04, z);

    scene.add(line);
}

/* BUILDINGS */

const colliders = [];

function createBuilding(x, z, width, height, depth) {

    const group = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        concrete
    );

    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;

    group.add(body);

    // Roof
    const roof = new THREE.Mesh(
        new THREE.BoxGeometry(
            width + 0.5,
            0.4,
            depth + 0.5
        ),
        darkConcrete
    );

    roof.position.y = height + 0.2;

    group.add(roof);

    // Window materials
    const glass = new THREE.MeshStandardMaterial({
        color: 0x07151e,
        metalness: 0.6,
        roughness: 0.25,
        emissive: 0x07131b
    });

    const windowsPerRow = Math.floor(width / 2.7);
    const rows = Math.floor(height / 3.5);

    for (let row = 0; row < rows; row++) {

        for (let col = 0; col < windowsPerRow; col++) {

            const windowMesh = new THREE.Mesh(
                new THREE.BoxGeometry(1.1, 1.6, 0.08),
                glass
            );

            windowMesh.position.set(
                -width / 2 + 1.5 + col * 2.5,
                2.2 + row * 3.5,
                depth / 2 + 0.05
            );

            group.add(windowMesh);
        }
    }

    // Side windows
    for (let row = 0; row < rows; row++) {

        const sideWindow = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 1.5, 1.1),
            glass
        );

        sideWindow.position.set(
            width / 2 + 0.05,
            2.2 + row * 3.5,
            0
        );

        group.add(sideWindow);
    }

    group.position.set(x, 0, z);

    scene.add(group);

    colliders.push({
        x,
        z,
        width,
        depth
    });
}

for (let z = 25; z > -110; z -= 20) {

    createBuilding(
        -15,
        z,
        13,
        20 + Math.random() * 22,
        14
    );

    createBuilding(
        15,
        z - 5,
        13,
        22 + Math.random() * 25,
        14
    );
}

/* ABANDONED CARS */

function createCar(x, z) {

    const car = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.75, 4.2),
        material(0x252e35, 0.4, 0.5)
    );

    body.position.y = 0.8;

    car.add(body);

    const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.85, 2),
        material(0x101e27, 0.25, 0.6)
    );

    cabin.position.set(0, 1.55, -0.2);

    car.add(cabin);

    const wheelMaterial = material(0x080a0d);

    for (const wx of [-1.1, 1.1]) {

        for (const wz of [-1.3, 1.3]) {

            const wheel = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.38,
                    0.38,
                    0.22,
                    16
                ),
                wheelMaterial
            );

            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(wx, 0.4, wz);

            car.add(wheel);
        }
    }

    car.position.set(x, 0, z);

    car.rotation.y = Math.random() * 0.3;

    scene.add(car);

    colliders.push({
        x,
        z,
        width: 3,
        depth: 5
    });
}

createCar(-5.3, 4);
createCar(5.2, -28);
createCar(-5.1, -48);

/* STREET LIGHTS */

function createStreetLight(x, z) {

    const group = new THREE.Group();

    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.13, 8, 12),
        metal
    );

    pole.position.y = 4;

    group.add(pole);

    const arm = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.1, 0.1),
        metal
    );

    arm.position.set(0.9, 7.8, 0);

    group.add(arm);

    const bulb = new THREE.PointLight(
        0x9bd9ff,
        18,
        20
    );

    bulb.position.set(1.7, 7.6, 0);

    group.add(bulb);

    group.position.set(x, 0, z);

    scene.add(group);
}

for (let z = 20; z > -100; z -= 25) {

    createStreetLight(-7.2, z);
    createStreetLight(7.2, z - 12);
}

/* RAIN */

const rainCount = 3500;

const rainPositions = new Float32Array(rainCount * 3);
const rainSpeeds = [];

for (let i = 0; i < rainCount; i++) {

    rainPositions[i * 3] = Math.random() * 100 - 50;
    rainPositions[i * 3 + 1] = Math.random() * 35;
    rainPositions[i * 3 + 2] = Math.random() * 120 - 60;

    rainSpeeds.push(15 + Math.random() * 15);
}

const rainGeometry = new THREE.BufferGeometry();

rainGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(rainPositions, 3)
);

const rain = new THREE.Points(
    rainGeometry,
    new THREE.PointsMaterial({
        color: 0xb6d8ed,
        size: 0.075,
        transparent: true,
        opacity: 0.65
    })
);

scene.add(rain);

function updateRain(delta) {

    const positions = rain.geometry.attributes.position.array;

    for (let i = 0; i < rainCount; i++) {

        positions[i * 3 + 1] -= rainSpeeds[i] * delta;

        if (positions[i * 3 + 1] < 0) {

            positions[i * 3 + 1] = 30;

            positions[i * 3] =
                camera.position.x + Math.random() * 80 - 40;

            positions[i * 3 + 2] =
                camera.position.z + Math.random() * 80 - 40;
        }
    }

    rain.geometry.attributes.position.needsUpdate = true;
}

/* EXTRACTION BEACON */

const beacon = new THREE.Group();

const beaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1.5, 0.7, 24),
    metal
);

beaconBase.position.y = 0.35;

beacon.add(beaconBase);

const beaconCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 4, 16),
    new THREE.MeshBasicMaterial({
        color: 0x19cfff
    })
);

beaconCore.position.y = 2.5;

beacon.add(beaconCore);

const beaconLight = new THREE.PointLight(
    0x00bfff,
    50,
    25
);

beaconLight.position.y = 3;

beacon.add(beaconLight);

beacon.position.set(0, 0, -85);

scene.add(beacon);

/* MONSTER MODEL */

const loader = new GLTFLoader();

let monster = null;
let monsterMixer = null;
let monsterAnimations = {};

let monsterMode = "patrol";

const monsterPosition = new THREE.Vector3(5, 0, -30);

function loadMonster() {

    loader.load(
        "./assets/models/monster.glb",

        (gltf) => {

            monster = gltf.scene;

            monster.scale.set(1.3, 1.3, 1.3);

            monster.position.copy(monsterPosition);

            monster.traverse((object) => {

                if (object.isMesh) {

                    object.castShadow = true;
                    object.receiveShadow = true;

                    if (object.material) {
                        object.material.roughness = 0.85;
                    }
                }
            });

            scene.add(monster);

            monsterMixer = new THREE.AnimationMixer(monster);

            gltf.animations.forEach((clip) => {

                monsterAnimations[clip.name.toLowerCase()] =
                    monsterMixer.clipAction(clip);
            });

            playMonsterAnimation("idle");
        },

        undefined,

        (error) => {

            console.error(
                "Monster model could not load:",
                error
            );

            showNotification(
                "MONSTER MODEL NOT FOUND"
            );
        }
    );
}

function playMonsterAnimation(name) {

    if (!monsterMixer) return;

    const animation = Object.keys(monsterAnimations).find(
        key => key.includes(name)
    );

    if (!animation) return;

    Object.values(monsterAnimations).forEach(action => {
        action.fadeOut(0.2);
    });

    const action = monsterAnimations[animation];

    action.reset();
    action.fadeIn(0.2);
    action.play();
}

loadMonster();

/* MONSTER AI */

const patrolPoints = [
    new THREE.Vector3(5, 0, -30),
    new THREE.Vector3(-5, 0, -48),
    new THREE.Vector3(4, 0, -62)
];

let patrolIndex = 0;

function updateMonster(delta) {

    if (!monster) return;

    const playerPosition = camera.position.clone();

    playerPosition.y = 0;

    const distance = monster.position.distanceTo(
        playerPosition
    );

    if (distance < CONFIG.monsterDetection) {

        monsterMode = "chase";

    } else {

        monsterMode = "patrol";
    }

    let target;
    let speed;

    if (monsterMode === "chase") {

        target = playerPosition;
        speed = CONFIG.monsterChaseSpeed;

        playMonsterAnimation("run");

    } else {

        target = patrolPoints[patrolIndex];
        speed = CONFIG.monsterSpeed;

        playMonsterAnimation("walk");

        if (monster.position.distanceTo(target) < 2) {

            patrolIndex =
                (patrolIndex + 1) % patrolPoints.length;
        }
    }

    const direction = new THREE.Vector3()
        .subVectors(target, monster.position);

    direction.y = 0;

    if (direction.lengthSq() > 0.01) {

        direction.normalize();

        monster.position.addScaledVector(
            direction,
            speed * delta
        );

        monster.rotation.y = Math.atan2(
            direction.x,
            direction.z
        );
    }

    if (distance < 1.8 && enemyDamageCooldown <= 0) {

        health -= 12;

        enemyDamageCooldown = 1.2;

        updateHealth();

        showNotification("THE CREATURE FOUND YOU");
    }

    enemyDamageCooldown -= delta;

    monsterMixer?.update(delta);
}

/* COLLISION */

function collides(x, z) {

    const radius = 0.7;

    for (const object of colliders) {

        if (
            Math.abs(x - object.x) <
                object.width / 2 + radius &&
            Math.abs(z - object.z) <
                object.depth / 2 + radius
        ) {
            return true;
        }
    }

    return false;
}

function movePlayer(dx, dz) {

    const nextX = camera.position.x + dx;

    if (!collides(nextX, camera.position.z)) {
        camera.position.x = nextX;
    }

    const nextZ = camera.position.z + dz;

    if (!collides(camera.position.x, nextZ)) {
        camera.position.z = nextZ;
    }
}

/* INPUT */

document.addEventListener("keydown", event => {

    keys[event.code] = true;

    if (
        event.code === "Space" &&
        grounded &&
        started &&
        !paused
    ) {

        velocityY = CONFIG.jumpPower;
        grounded = false;
    }

    if (event.code === "KeyF" && started && !paused) {

        flashlightEnabled = !flashlightEnabled;

        flashlight.visible = flashlightEnabled;
        flashlightFill.visible = flashlightEnabled;

        showNotification(
            flashlightEnabled
                ? "FLASHLIGHT ON"
                : "FLASHLIGHT OFF"
        );
    }
});

document.addEventListener("keyup", event => {
    keys[event.code] = false;
});

/* MOUSE LOOK */

document.addEventListener("mousemove", event => {

    if (
        !started ||
        paused ||
        document.pointerLockElement !== renderer.domElement
    ) {
        return;
    }

    yaw -= event.movementX * 0.002;
    pitch -= event.movementY * 0.002;

    pitch = THREE.MathUtils.clamp(
        pitch,
        -1.45,
        1.45
    );

    camera.rotation.order = "YXZ";

    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
});

/* START */

startBtn.addEventListener("click", () => {

    started = true;
    paused = false;

    mainMenu.style.display = "none";
    gameHUD.style.display = "block";
    pauseMenu.style.display = "none";

    renderer.domElement.requestPointerLock();

    showNotification("ENTERING QUARANTINE ZONE");

    message.textContent =
        "REACH THE EXTRACTION BEACON";
});

/* PAUSE */

document.addEventListener("pointerlockchange", () => {

    if (
        started &&
        !gameOver &&
        document.pointerLockElement !== renderer.domElement
    ) {

        paused = true;
        pauseMenu.style.display = "flex";
    }
});

resumeBtn.addEventListener("click", () => {

    paused = false;

    pauseMenu.style.display = "none";

    renderer.domElement.requestPointerLock();
});

/* PLAYER MOVEMENT */

function updatePlayer(delta) {

    const forward = new THREE.Vector3(
        -Math.sin(yaw),
        0,
        -Math.cos(yaw)
    );

    const right = new THREE.Vector3(
        Math.cos(yaw),
        0,
        -Math.sin(yaw)
    );

    const direction = new THREE.Vector3();

    if (keys.KeyW) direction.add(forward);
    if (keys.KeyS) direction.sub(forward);
    if (keys.KeyA) direction.sub(right);
    if (keys.KeyD) direction.add(right);

    const moving = direction.lengthSq() > 0;

    if (moving) direction.normalize();

    const sprinting =
        (keys.ShiftLeft || keys.ShiftRight) &&
        moving &&
        stamina > 0;

    const speed = sprinting
        ? CONFIG.sprintSpeed
        : CONFIG.walkSpeed;

    if (sprinting) {
        stamina -= 30 * delta;
    } else {
        stamina += 18 * delta;
    }

    stamina = THREE.MathUtils.clamp(
        stamina,
        0,
        CONFIG.maxStamina
    );

    if (moving) {

        movePlayer(
            direction.x * speed * delta,
            direction.z * speed * delta
        );
    }

    velocityY -= CONFIG.gravity * delta;

    camera.position.y += velocityY * delta;

    if (camera.position.y <= 1.7) {

        camera.position.y = 1.7;

        velocityY = 0;
        grounded = true;
    }

    staminaText.textContent =
        Math.round(stamina) + "%";

    staminaBar.style.width = stamina + "%";
}

/* FLASHLIGHT UPDATE */

function updateFlashlight() {

    const direction = new THREE.Vector3();

    camera.getWorldDirection(direction);

    flashlight.position.copy(camera.position);

    flashlightTarget.position.copy(
        camera.position.clone().add(
            direction.multiplyScalar(12)
        )
    );

    flashlightFill.position.copy(camera.position);

    fillTarget.position.copy(
        camera.position.clone().add(
            direction.multiplyScalar(8)
        )
    );

    flashlight.visible =
        flashlightEnabled && battery > 0;

    flashlightFill.visible =
        flashlightEnabled && battery > 0;
}

/* HEALTH */

function updateHealth() {

    health = THREE.MathUtils.clamp(
        health,
        0,
        CONFIG.maxHealth
    );

    healthText.textContent =
        Math.round(health) + "%";

    healthBar.style.width = health + "%";

    if (health <= 0) {

        finishGame("MISSION FAILED");
    }
}

/* BATTERY */

function updateBattery(delta) {

    if (flashlightEnabled) {

        battery -= 0.4 * delta;

    } else {

        battery += 0.15 * delta;
    }

    battery = THREE.MathUtils.clamp(
        battery,
        0,
        100
    );

    if (battery <= 0) {

        flashlightEnabled = false;

        showNotification("FLASHLIGHT BATTERY EMPTY");
    }
}

/* EXTRACTION */

function checkExtraction() {

    const distance = camera.position.distanceTo(
        beacon.position
    );

    if (distance < 3.5) {

        finishGame("EXTRACTION SUCCESSFUL");
    }
}

/* END GAME */

function finishGame(title) {

    gameOver = true;
    paused = true;

    document.exitPointerLock();

    pauseMenu.style.display = "flex";

    pauseMenu.innerHTML = `
        <h1>${title}</h1>
        <button onclick="location.reload()">
            PLAY AGAIN
        </button>
    `;
}

/* NOTIFICATION */

function showNotification(text) {

    notification.textContent = text;

    clearTimeout(notificationTimeout);

    notificationTimeout = setTimeout(() => {
        notification.textContent = "";
    }, 2500);
}

/* LIGHTNING */

let lightningTimer = 0;

function updateLightning(delta) {

    lightningTimer -= delta;

    if (lightningTimer <= 0) {

        lightningTimer = 6 + Math.random() * 8;

        if (Math.random() > 0.5) {

            ambient.intensity = 2.5;

            setTimeout(() => {

                ambient.intensity = 0.7;

            }, 130);
        }
    }
}

/* BEACON */

function updateBeacon() {

    beacon.rotation.y += 0.004;

    beaconLight.intensity =
        40 + Math.sin(performance.now() * 0.003) * 15;
}

/* MAIN LOOP */

function animate() {

    requestAnimationFrame(animate);

    const delta = Math.min(
        clock.getDelta(),
        0.05
    );

    if (started && !paused && !gameOver) {

        updatePlayer(delta);

        updateMonster(delta);

        updateRain(delta);

        updateFlashlight();

        updateBattery(delta);

        updateLightning(delta);

        updateBeacon();

        checkExtraction();
    }

    renderer.render(scene, camera);
}

animate();

/* RESIZE */

window.addEventListener("resize", () => {

    camera.aspect = innerWidth / innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(innerWidth, innerHeight);

    renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.5)
    );
});