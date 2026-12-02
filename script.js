const welcome = document.querySelector("#welcome");
const game = document.querySelector("#game");
const playButton = document.querySelector("#play-button");
const continueButton = document.querySelector("#continue-button");
const continueLabel = document.querySelector("#continue-label");
const homeButton = document.querySelector("#home-button");
const resetButton = document.querySelector("#reset-button");
const levelCompletePanel = document.querySelector("#level-complete");
const completionEyebrow = document.querySelector("#completion-eyebrow");
const completionTitle = document.querySelector("#completion-title");
const completionCopy = document.querySelector("#completion-copy");
const continueLevelButton = document.querySelector("#continue-level-button");
const playAgainButton = document.querySelector("#play-again-button");
const garden = document.querySelector("#garden");
const world = document.querySelector("#garden-world");
const canvas = document.querySelector("#bonsai-canvas");
const context = canvas.getContext("2d");
const growthCount = document.querySelector("#growth-count");
const scoreCount = document.querySelector("#score-count");
const healthMeter = document.querySelector("#health-meter");
const healthCount = document.querySelector("#health-count");
const healthAnnouncement = document.querySelector("#health-announcement");
const coinCount = document.querySelector("#coin-count");
const foundLeafCount = document.querySelector("#found-leaf-count");
const seedCount = document.querySelector("#seed-count");
const collectionAnnouncement = document.querySelector("#collection-announcement");
const gardenMessage = document.querySelector("#garden-message");
const gardenHint = document.querySelector("#garden-hint");
const levelEyebrow = document.querySelector("#level-eyebrow");
const levelFooter = document.querySelector("#level-footer");
const gameHeadingLead = document.querySelector("#heading-lead");
const gameHeadingSubtitle = document.querySelector("#heading-subtitle");
const settingsButton = document.querySelector("#settings-button");
const controlsButton = document.querySelector("#controls-button");
const settingsDialog = document.querySelector("#settings-dialog");
const controlsDialog = document.querySelector("#controls-dialog");
const motionToggle = document.querySelector("#motion-toggle");
const musicToggle = document.querySelector("#music-toggle");
const soundToggle = document.querySelector("#sound-toggle");
const paletteSelect = document.querySelector("#palette-select");
const player = document.querySelector("#player");
const movementButtons = document.querySelectorAll("[data-move]");
const collectibleWorld = document.querySelector("#garden-collectibles");
const damageEffects = document.querySelector("#garden-damage-effects");
const enemyWorld = document.querySelector("#garden-enemies");
const puzzleWorld = document.querySelector("#garden-puzzles");
const checkpointWorld = document.querySelector("#garden-checkpoints");
const checkpointAnnouncement = document.querySelector("#checkpoint-announcement");
const quietNote = document.querySelector(".quiet-note");

const leafPalettes = {
	garden: ["#738b59", "#84966a", "#9ba577", "#bd9b68"],
	autumn: ["#bb7545", "#d39750", "#d8b46b", "#9d704b"],
	blossom: ["#c77d87", "#d99ca0", "#b981a3", "#d6b77c"]
};

let leaves = [];
let currentPalette = paletteSelect.value;
let playerPosition;
let worldSize = { width: 0, height: 0 };
let cameraPosition;
let movementFrame = 0;
let lastMovementFrame = null;
let enemyFrame = 0;
let lastEnemyFrame = null;
let enemyElapsed = 0;
let walkTimer;
let audioContext;
let musicGain;
let effectsGain;
let musicTimer;
let musicNoteIndex = 0;
let lastFootstepAt = 0;
const heldKeys = new Set();
const heldPadDirections = new Set();
const padStartPositions = new Map();

const movementKeys = {
	ArrowUp: "up",
	KeyW: "up",
	ArrowDown: "down",
	KeyS: "down",
	ArrowLeft: "left",
	KeyA: "left",
	ArrowRight: "right",
	KeyD: "right"
};
const movementVectors = {
	up: [0, 1],
	down: [0, -1],
	left: [-1, 0],
	right: [1, 0]
};
const movementSpeed = 190;
const maximumHealth = 3;
const damageInvulnerability = 1000;
const enemyContactRadius = 21;
const enemyContactCooldown = damageInvulnerability;
const collectiblePoints = { coin: 10, leaf: 5, seed: 25 };
const gardenMelody = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880, 783.99];

function playTone(frequency, duration, volume, waveform = "sine", delay = 0) {
	if (!audioContext || !effectsGain || !soundToggle.checked) return;
	const start = audioContext.currentTime + delay;
	const oscillator = audioContext.createOscillator();
	const envelope = audioContext.createGain();
	oscillator.type = waveform;
	oscillator.frequency.setValueAtTime(frequency, start);
	envelope.gain.setValueAtTime(.0001, start);
	envelope.gain.exponentialRampToValueAtTime(volume, start + .025);
	envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
	oscillator.connect(envelope);
	envelope.connect(effectsGain);
	oscillator.start(start);
	oscillator.stop(start + duration + .02);
}

function playSoundEffect(name) {
	if (!soundToggle.checked) return;
	switch (name) {
		case "button":
			playTone(620, .055, .13, "sine");
			break;
		case "step":
			playTone(165 + Math.random() * 25, .075, .07, "triangle");
			break;
		case "collect":
			playTone(740, .16, .2, "sine");
			playTone(988, .22, .14, "sine", .09);
			break;
		case "complete":
			[523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) =>
				playTone(frequency, .48, .18, "sine", index * .13)
			);
			break;
		default:
			break;
	}
}

function playNextGardenNote() {
	if (!musicGain || !audioContext || !musicToggle.checked) return;
	const oscillator = audioContext.createOscillator();
	const envelope = audioContext.createGain();
	const start = audioContext.currentTime + .02;
	const frequency = gardenMelody[musicNoteIndex % gardenMelody.length];
	musicNoteIndex += 1;
	oscillator.type = "sine";
	oscillator.frequency.setValueAtTime(frequency, start);
	envelope.gain.setValueAtTime(.0001, start);
	envelope.gain.exponentialRampToValueAtTime(.12, start + .1);
	envelope.gain.exponentialRampToValueAtTime(.0001, start + .72);
	oscillator.connect(envelope);
	envelope.connect(musicGain);
	oscillator.start(start);
	oscillator.stop(start + .75);
}

function syncGardenMusic() {
	if (!audioContext || !musicGain) return;
	musicGain.gain.setTargetAtTime(musicToggle.checked ? .16 : .0001, audioContext.currentTime, .12);
	window.clearInterval(musicTimer);
	musicTimer = 0;
	if (musicToggle.checked) {
		playNextGardenNote();
		musicTimer = window.setInterval(playNextGardenNote, 780);
	}
}

function initializeAudio() {
	if (!audioContext) {
		const AudioContextConstructor = window.AudioContext;
		if (!AudioContextConstructor) return;
		audioContext = new AudioContextConstructor();
		musicGain = audioContext.createGain();
		effectsGain = audioContext.createGain();
		musicGain.gain.value = .0001;
		effectsGain.gain.value = .5;
		musicGain.connect(audioContext.destination);
		effectsGain.connect(audioContext.destination);

		[130.81, 196].forEach((frequency) => {
			const drone = audioContext.createOscillator();
			const droneGain = audioContext.createGain();
			drone.type = "sine";
			drone.frequency.value = frequency;
			droneGain.gain.value = .08;
			drone.connect(droneGain);
			droneGain.connect(musicGain);
			drone.start();
		});
	}
	if (audioContext.state === "suspended") {
		audioContext.resume().catch((error) => console.error("Garden audio could not resume.", error));
	}
	if (!musicTimer && musicToggle.checked) syncGardenMusic();
}
const collectibleLayouts = [
	{ id: "coin-1", type: "coin", x: .18, y: .16 },
	{ id: "leaf-1", type: "leaf", x: .31, y: .18 },
	{ id: "seed-1", type: "seed", x: .52, y: .27 },
	{ id: "coin-2", type: "coin", x: .34, y: .45 },
	{ id: "leaf-2", type: "leaf", x: .18, y: .43 },
	{ id: "seed-2", type: "seed", x: .06, y: .54 },
	{ id: "coin-3", type: "coin", x: .59, y: .17 },
	{ id: "leaf-3", type: "leaf", x: .62, y: .67 },
	{ id: "coin-4", type: "coin", x: .88, y: .2 },
	{ id: "seed-3", type: "seed", x: .65, y: .94 },
	{ id: "leaf-4", type: "leaf", x: .4, y: .94 },
	{ id: "coin-5", type: "coin", x: .87, y: .76 },
	{ id: "leaf-5", type: "leaf", x: .91, y: .88 }
];
const levelTwoCollectibleLayouts = [
	{ id: "l2-coin-1", type: "coin", x: .16, y: .72 },
	{ id: "l2-leaf-1", type: "leaf", x: .26, y: .59 },
	{ id: "l2-seed-1", type: "seed", x: .38, y: .43 },
	{ id: "l2-coin-2", type: "coin", x: .45, y: .57 },
	{ id: "l2-leaf-2", type: "leaf", x: .55, y: .55 },
	{ id: "l2-seed-2", type: "seed", x: .64, y: .39 },
	{ id: "l2-coin-3", type: "coin", x: .73, y: .43 },
	{ id: "l2-leaf-3", type: "leaf", x: .84, y: .55 },
	{ id: "l2-coin-4", type: "coin", x: .9, y: .48 },
	{ id: "l2-seed-3", type: "seed", x: .12, y: .84 },
	{ id: "l2-leaf-4", type: "leaf", x: .31, y: .83 },
	{ id: "l2-coin-5", type: "coin", x: .59, y: .78 },
	{ id: "l2-leaf-5", type: "leaf", x: .77, y: .25 }
];
const levelThreeCollectibleLayouts = [
	{ id: "l3-coin-1", type: "coin", x: .15, y: .78 },
	{ id: "l3-leaf-1", type: "leaf", x: .24, y: .68 },
	{ id: "l3-seed-1", type: "seed", x: .31, y: .54 },
	{ id: "l3-coin-2", type: "coin", x: .4, y: .61 },
	{ id: "l3-leaf-2", type: "leaf", x: .48, y: .48 },
	{ id: "l3-seed-2", type: "seed", x: .56, y: .56 },
	{ id: "l3-coin-3", type: "coin", x: .65, y: .4 },
	{ id: "l3-leaf-3", type: "leaf", x: .73, y: .35 },
	{ id: "l3-coin-4", type: "coin", x: .82, y: .29 },
	{ id: "l3-seed-3", type: "seed", x: .88, y: .18 },
	{ id: "l3-leaf-4", type: "leaf", x: .19, y: .9 },
	{ id: "l3-coin-5", type: "coin", x: .57, y: .82 },
	{ id: "l3-leaf-5", type: "leaf", x: .78, y: .74 }
];
const enemyLayouts = {
	1: [
		{ type: "snail", label: "wandering snail", x: .48, y: .57, rangeX: .055, rangeY: 0, speed: .55, phase: 0 }
	],
	2: [
		{ type: "beetle", label: "patrolling beetle", x: .43, y: .81, rangeX: .055, rangeY: 0, speed: .85, phase: .8 },
		{ type: "firefly", label: "glowing firefly", x: .84, y: .52, rangeX: .04, rangeY: .06, speed: .7, phase: 2.2 }
	],
	3: [
		{ type: "beetle", label: "patrolling beetle", x: .23, y: .48, rangeX: .04, rangeY: 0, speed: 1.05, phase: .3 },
		{ type: "firefly", label: "glowing firefly", x: .53, y: .22, rangeX: .04, rangeY: .055, speed: .8, phase: 1.5 },
		{ type: "moth", label: "hovering moth", x: .72, y: .82, rangeX: .045, rangeY: .035, speed: .65, phase: 2.8 },
		{ type: "beetle", label: "patrolling beetle", x: .87, y: .62, rangeX: .03, rangeY: 0, speed: .95, phase: 4.1 }
	]
};
const puzzleLayouts = {
	1: {
		crates: [{ x: .23, y: .82 }],
		plates: [{ x: .37, y: .82 }],
		switches: [{ x: .66, y: .82, label: "Grove lever" }]
	},
	2: {
		crates: [{ x: .16, y: .9 }, { x: .47, y: .9 }],
		plates: [{ x: .3, y: .9 }, { x: .61, y: .9 }],
		switches: [{ x: .82, y: .9, label: "Fernwood lever" }]
	},
	3: {
		crates: [{ x: .15, y: .91 }, { x: .44, y: .91 }],
		plates: [{ x: .29, y: .91 }, { x: .58, y: .91 }],
		switches: [
			{ x: .76, y: .91, label: "Sunstone lever" },
			{ x: .76, y: .73, label: "Sanctuary lever" }
		]
	}
};
const checkpointLayouts = {
	1: { id: "grove-waystone", label: "Grove waystone", x: .52, y: .61 },
	2: { id: "fernwood-lantern", label: "Fernwood lantern", x: .53, y: .47 },
	3: { id: "sunstone-marker", label: "Sunstone marker", x: .53, y: .55 }
};
const levelConfigs = {
	1: {
		name: "The Gentle Grove",
		headingLead: "A gentle path",
		headingSubtitle: "to the garden gate.",
		instructions: "Push the mossy block onto its glowing plate and pull the nearby lever to open the garden gate. Avoid the roaming snail.",
		startY: .58,
		finishX: .92,
		finishY: .58,
		message: "Follow the path to the garden gate."
	},
	2: {
		name: "The Moonlit Fernwood",
		headingLead: "Through the fernwood",
		headingSubtitle: "beneath the moon.",
		instructions: "Push both blocks onto their glowing plates and pull the lever to open the lantern gate. Avoid thorns and roaming critters.",
		startY: .72,
		finishX: .92,
		finishY: .5,
		message: "Find the lantern gate through the fernwood."
	},
	3: {
		name: "The Sunstone Sanctuary",
		headingLead: "Climb the sunstone trail",
		headingSubtitle: "to the final shrine.",
		instructions: "Set both blocks on their plates and pull both levers to open the sanctuary. Avoid thorn patches and roaming critters.",
		startY: .78,
		finishX: .92,
		finishY: .24,
		message: "Climb the ridge to the final sanctuary."
	}
};
let collectibles = [];
let collectionCounts = { coin: 0, leaf: 0, seed: 0 };
let playerScore = 0;
let playerHealth = maximumHealth;
let invulnerableUntil = 0;
let enemyContactUntil = 0;
let enemies = [];
let puzzleCrates = [];
let puzzlePlates = [];
let puzzleSwitches = [];
let puzzleDoorOpen = false;
let puzzleDoorElement;
let checkpointElement;
let activeCheckpointId = "";
let savedProgress = null;
let checkpointStorageIssue = "";
const checkpointStorageKey = "bonsai-pantograph-checkpoint-v1";
let damageTimer;
let levelComplete = false;
let currentLevel = 1;
let cachedTerrainFeatures;
let cachedTerrainLevel = 0;
let cachedTerrainWidth = 0;
let cachedTerrainHeight = 0;
const pondLayouts = [
	{ x: .53, y: .22, radiusX: .075, radiusY: .055 },
	{ x: .79, y: .82, radiusX: .055, radiusY: .045 }
];
const levelTwoPondLayouts = [
	{ x: .28, y: .25, radiusX: .095, radiusY: .075 },
	{ x: .76, y: .79, radiusX: .09, radiusY: .07 }
];
const levelThreePondLayouts = [
	{ x: .35, y: .43, radiusX: .078, radiusY: .067 },
	{ x: .69, y: .63, radiusX: .09, radiusY: .07 },
	{ x: .83, y: .18, radiusX: .055, radiusY: .045 }
];
let currentTerrain = "";

function showGame(isPlaying, progress = null) {
	welcome.classList.toggle("hidden", isPlaying);
	game.classList.toggle("hidden", !isPlaying);
	game.setAttribute("aria-hidden", String(!isPlaying));
	if (isPlaying) {
		if (progress) {
			currentLevel = progress.level;
			updateLevelPresentation();
			renderEnemies();
			renderPuzzle();
			renderCheckpoint();
		}
		document.querySelector("#game-instructions").textContent = levelConfigs[currentLevel].instructions;
		gardenHint.textContent = currentLevel === 3
			? "Push blocks to plates · pull levers · mind the thorns"
			: currentLevel === 2
				? "Push blocks to plates · pull levers · dodge thorns"
				: "Push block to plate · pull the lever · find the gate";
		resizeCanvas();
		if (!enemies.length) renderEnemies();
		if (!puzzleDoorElement) {
			renderPuzzle();
			gardenMessage.textContent = getPuzzleHint();
		}
		if (!checkpointElement) renderCheckpoint();
		if (progress) restoreSavedProgress(progress);
		layoutPlayer();
		if (!cameraPosition) cameraPosition = getCameraTarget();
		renderCamera();
		drawBonsai();
		startEnemyMovement();
		garden.focus({ preventScroll: true });
	} else {
		stopPlayerMovement();
		stopEnemyMovement();
	}
}

function layoutPlayer() {
	const width = worldSize.width;
	const height = worldSize.height;
	if (!width || !height) return;

	player.style.width = `${Math.max(58, Math.min(90, garden.clientWidth * .13))}px`;
	const playerBounds = player.getBoundingClientRect();
	if (!playerPosition) {
		const { startY } = levelConfigs[currentLevel];
		playerPosition = {
			x: width * .08,
			y: height * (1 - startY) - playerBounds.height * .165
		};
	}
	playerPosition.x = Math.max(4, Math.min(playerPosition.x, width - playerBounds.width - 4));
	playerPosition.y = Math.max(4, Math.min(playerPosition.y, height - playerBounds.height - 4));
	player.style.transform = `translate3d(${playerPosition.x}px, ${-playerPosition.y}px, 0)`;
}

function getCameraTarget() {
	const viewportWidth = garden.clientWidth;
	const viewportHeight = garden.clientHeight;
	const playerBounds = player.getBoundingClientRect();
	const maxX = Math.max(0, worldSize.width - viewportWidth);
	const maxY = Math.max(0, worldSize.height - viewportHeight);
	const playerTop = worldSize.height - playerPosition.y - playerBounds.height;

	return {
		x: Math.max(0, Math.min(playerPosition.x + playerBounds.width / 2 - viewportWidth / 2, maxX)),
		y: Math.max(0, Math.min(playerTop + playerBounds.height / 2 - viewportHeight / 2, maxY))
	};
}

function renderCamera() {
	if (!cameraPosition) return;
	world.style.transform = `translate3d(${-cameraPosition.x}px, ${-cameraPosition.y}px, 0)`;
}

function updateCamera(elapsed) {
	const target = getCameraTarget();
	const ease = 1 - Math.exp(-9 * elapsed);
	cameraPosition.x += (target.x - cameraPosition.x) * ease;
	cameraPosition.y += (target.y - cameraPosition.y) * ease;

	if (Math.abs(target.x - cameraPosition.x) < .1) cameraPosition.x = target.x;
	if (Math.abs(target.y - cameraPosition.y) < .1) cameraPosition.y = target.y;
	renderCamera();
	return cameraPosition.x === target.x && cameraPosition.y === target.y;
}

function activeMovementDirections() {
	const directions = new Set(heldPadDirections);
	heldKeys.forEach((code) => {
		if (movementKeys[code]) directions.add(movementKeys[code]);
	});
	return directions;
}

function terrainFeatures() {
	if (cachedTerrainFeatures
		&& cachedTerrainLevel === currentLevel
		&& cachedTerrainWidth === worldSize.width
		&& cachedTerrainHeight === worldSize.height) {
		return cachedTerrainFeatures;
	}

	const shortSide = Math.min(worldSize.width, worldSize.height);
	const pondLayoutsForLevel = currentLevel === 3
		? levelThreePondLayouts
		: currentLevel === 2 ? levelTwoPondLayouts : pondLayouts;
	const ponds = pondLayoutsForLevel.map((pond) => ({
		x: worldSize.width * pond.x,
		y: worldSize.height * pond.y,
		radiusX: worldSize.width * pond.radiusX,
		radiusY: worldSize.height * pond.radiusY,
		angle: 0
	}));
	const platformLayouts = currentLevel === 3
		? [
			{ x: .28, y: .43 }, { x: .31, y: .43 }, { x: .34, y: .43 }, { x: .37, y: .43 }, { x: .4, y: .43 },
			{ x: .64, y: .63 }, { x: .68, y: .63 }, { x: .72, y: .63 }, { x: .76, y: .63 }, { x: .8, y: .63 },
			{ x: .8, y: .18 }, { x: .83, y: .18 }, { x: .86, y: .18 }
		]
		: currentLevel === 2
			? [
			{ x: .17, y: .25 }, { x: .21, y: .25 }, { x: .25, y: .25 },
			{ x: .29, y: .25 }, { x: .33, y: .25 }, { x: .37, y: .25 },
			{ x: .67, y: .76 }, { x: .71, y: .78 }, { x: .75, y: .79 },
			{ x: .79, y: .8 }, { x: .83, y: .82 }, { x: .87, y: .83 }
		]
			: [
			{ x: .47, y: .22 }, { x: .49, y: .22 }, { x: .51, y: .22 },
			{ x: .53, y: .22 }, { x: .55, y: .22 }, { x: .57, y: .22 }
		];
	const platforms = platformLayouts.map((platform) => ({
		x: worldSize.width * platform.x,
		y: worldSize.height * platform.y,
		radiusX: shortSide * (currentLevel === 3 ? .02 : currentLevel === 2 ? .022 : .025),
		radiusY: shortSide * (currentLevel === 3 ? .016 : currentLevel === 2 ? .018 : .02),
		angle: -.08
	}));
	const obstacleLayouts = currentLevel === 3
		? [
			{ type: "boulder", x: .18, y: .62, size: .03 },
			{ type: "thorn", x: .27, y: .76, size: .034 },
			{ type: "log", x: .31, y: .49, length: .05, thickness: .014, angle: -.35 },
			{ type: "thorn", x: .43, y: .68, size: .032 },
			{ type: "boulder", x: .49, y: .35, size: .028 },
			{ type: "log", x: .56, y: .69, length: .065, thickness: .016, angle: .18 },
			{ type: "thorn", x: .64, y: .43, size: .036 },
			{ type: "boulder", x: .74, y: .28, size: .03 },
			{ type: "log", x: .82, y: .48, length: .055, thickness: .014, angle: -.28 },
			{ type: "thorn", x: .88, y: .34, size: .03 }
		]
		: currentLevel === 2
			? [
			{ type: "boulder", x: .2, y: .57, size: .029 },
			{ type: "thorn", x: .32, y: .48, size: .032 },
			{ type: "log", x: .4, y: .68, length: .052, thickness: .014, angle: -.22 },
			{ type: "boulder", x: .49, y: .57, size: .028 },
			{ type: "log", x: .61, y: .49, length: .062, thickness: .015, angle: .24 },
			{ type: "thorn", x: .72, y: .36, size: .034 },
			{ type: "stump", x: .86, y: .27, size: .03 }
		]
			: [
			{ type: "boulder", x: .38, y: .57, size: .024 },
			{ type: "boulder", x: .68, y: .63, size: .022 }
		];
	const obstacles = obstacleLayouts.map((obstacle) => ({
		...obstacle,
		x: worldSize.width * obstacle.x,
		y: worldSize.height * obstacle.y,
		radius: obstacle.size ? shortSide * obstacle.size : 0,
		halfLength: obstacle.length ? worldSize.width * obstacle.length : 0,
		thickness: obstacle.thickness ? shortSide * obstacle.thickness : 0
	}));
	cachedTerrainLevel = currentLevel;
	cachedTerrainWidth = worldSize.width;
	cachedTerrainHeight = worldSize.height;
	cachedTerrainFeatures = { ponds, platforms, obstacles };
	return cachedTerrainFeatures;
}

function updateCollectionCounts() {
	scoreCount.textContent = String(playerScore);
	coinCount.textContent = String(collectionCounts.coin);
	foundLeafCount.textContent = String(collectionCounts.leaf);
	seedCount.textContent = String(collectionCounts.seed);
}

function updateHealthDisplay() {
	const hearts = healthMeter.querySelectorAll(".health-heart");
	hearts.forEach((heart, index) => {
		const isFilled = index < playerHealth;
		heart.classList.toggle("is-empty", !isFilled);
		heart.textContent = isFilled ? "♥" : "♡";
	});
	healthMeter.setAttribute("aria-label", `Moss has ${playerHealth} of ${maximumHealth} hearts`);
	healthCount.textContent = `${playerHealth} / ${maximumHealth}`;
}

function showDamageEffect() {
	player.classList.add("is-damaged");
	window.clearTimeout(damageTimer);
	damageTimer = window.setTimeout(() => player.classList.remove("is-damaged"), damageInvulnerability);

	const dimensions = { width: player.offsetWidth, height: player.offsetHeight };
	const burst = document.createElement("span");
	burst.className = "damage-burst";
	burst.style.left = `${playerPosition.x + dimensions.width / 2}px`;
	burst.style.top = `${worldSize.height - playerPosition.y - dimensions.height * .58}px`;
	for (let index = 0; index < 5; index += 1) {
		const spark = document.createElement("span");
		spark.className = "damage-burst__spark";
		spark.textContent = index % 2 ? "+" : "✦";
		spark.style.setProperty("--spark-angle", `${index * 72 - 90}deg`);
		burst.append(spark);
	}
	damageEffects.append(burst);
	window.setTimeout(() => burst.remove(), 650);
}

function takeDamage(cause = "Ouch! The brambles hurt Moss.") {
	if (playerHealth <= 0 || performance.now() < invulnerableUntil) return;
	playerHealth = Math.max(0, playerHealth - 1);
	invulnerableUntil = performance.now() + damageInvulnerability;
	updateHealthDisplay();
	showDamageEffect();
	const message = playerHealth
		? `${cause} ${playerHealth} hearts left.`
		: "Moss is out of hearts. Start over to restore health.";
	gardenMessage.textContent = message;
	healthAnnouncement.textContent = message;
	currentTerrain = "";

	if (!playerHealth) {
		stopPlayerMovement();
		stopEnemyMovement();
		heldKeys.clear();
		heldPadDirections.clear();
	}
}

function renderCollectibles() {
	const collectedIds = new Set(collectibles.filter((item) => item.collected).map((item) => item.id));
	const layouts = currentLevel === 3
		? levelThreeCollectibleLayouts
		: currentLevel === 2 ? levelTwoCollectibleLayouts : collectibleLayouts;
	collectibles = layouts.map((layout) => ({
		...layout,
		x: worldSize.width * layout.x,
		y: worldSize.height * layout.y,
		radius: layout.type === "seed" ? 16 : 14,
		collected: collectedIds.has(layout.id),
		element: null
	}));
	collectibleWorld.replaceChildren();

	collectibles.forEach((item, index) => {
		if (item.collected) return;
		const element = document.createElement("span");
		element.className = `collectible collectible--${item.type}`;
		element.style.left = `${item.x}px`;
		element.style.top = `${item.y}px`;
		element.style.animationDelay = `${(index % 5) * -0.28}s`;
		const art = document.createElement("span");
		art.className = "collectible__art";
		element.append(art);
		item.element = element;
		collectibleWorld.append(element);
	});
}

function renderEnemies(resetElapsed = true) {
	if (resetElapsed) {
		enemyElapsed = 0;
		enemyContactUntil = 0;
	}
	enemies = enemyLayouts[currentLevel].map((layout) => {
		const element = document.createElement("span");
		element.className = `garden-enemy garden-enemy--${layout.type}`;
		element.setAttribute("role", "img");
		element.setAttribute("aria-label", layout.label);
		["shadow", "body", "shell", "wings", "eyes", "legs"].forEach((part) => {
			const detail = document.createElement("span");
			detail.className = `garden-enemy__${part}`;
			detail.setAttribute("aria-hidden", "true");
			element.append(detail);
		});
		return { ...layout, baseX: layout.x, baseY: layout.y, element, x: 0, y: 0, previousX: 0 };
	});
	enemyWorld.replaceChildren(...enemies.map((enemy) => enemy.element));
	updateEnemyPositions();
}

function renderPuzzle(reset = true) {
	const layout = puzzleLayouts[currentLevel];
	if (reset) {
		puzzleCrates = layout.crates.map(({ x, y }, index) => ({
			xRatio: x,
			yRatio: y,
			sizeRatio: .075,
			label: `Movable garden block ${index + 1}`
		}));
		puzzlePlates = layout.plates.map(({ x, y }, index) => ({
			xRatio: x,
			yRatio: y,
			label: `Pressure plate ${index + 1}`,
			element: null
		}));
		puzzleSwitches = layout.switches.map(({ x, y, label }) => ({
			xRatio: x,
			yRatio: y,
			label,
			active: false,
			element: null
		}));
		puzzleDoorOpen = false;
	}

	puzzleWorld.replaceChildren();
	puzzlePlates.forEach((plate, index) => {
		plate.element = document.createElement("span");
		plate.element.className = "puzzle-plate";
		plate.element.setAttribute("role", "img");
		plate.element.setAttribute("aria-label", plate.label);
		puzzleWorld.append(plate.element);
	});
	puzzleCrates.forEach((crate) => {
		crate.element = document.createElement("span");
		crate.element.className = "puzzle-crate";
		crate.element.setAttribute("role", "img");
		crate.element.setAttribute("aria-label", crate.label);
		puzzleWorld.append(crate.element);
	});
	puzzleSwitches.forEach((puzzleSwitch, index) => {
		puzzleSwitch.element = document.createElement("button");
		puzzleSwitch.element.type = "button";
		puzzleSwitch.element.className = "puzzle-switch";
		puzzleSwitch.element.textContent = "↟";
		puzzleSwitch.element.setAttribute("aria-label", `Pull ${puzzleSwitch.label}`);
		puzzleSwitch.element.addEventListener("click", (event) => {
			event.stopPropagation();
			activatePuzzleSwitch(index);
		});
		puzzleWorld.append(puzzleSwitch.element);
	});

	puzzleDoorElement = document.createElement("span");
	puzzleDoorElement.className = "puzzle-door";
	puzzleDoorElement.setAttribute("role", "img");
	puzzleWorld.append(puzzleDoorElement);
	updatePuzzleElements();
	updatePuzzleState(false);
}

function renderCheckpoint() {
	const checkpoint = checkpointLayouts[currentLevel];
	checkpointElement = document.createElement("span");
	checkpointElement.className = "garden-checkpoint";
	checkpointElement.setAttribute("role", "img");
	checkpointElement.setAttribute("aria-label", `${checkpoint.label}, not yet reached`);
	checkpointWorld.replaceChildren(checkpointElement);
	updateCheckpointElement();
}

function updateCheckpointElement() {
	if (!checkpointElement) return;
	const checkpoint = checkpointLayouts[currentLevel];
	checkpointElement.style.left = `${worldSize.width * checkpoint.x}px`;
	checkpointElement.style.top = `${worldSize.height * checkpoint.y}px`;
	const active = activeCheckpointId === checkpoint.id;
	checkpointElement.classList.toggle("is-active", active);
	checkpointElement.setAttribute("aria-label", `${checkpoint.label}${active ? ", saved" : ", not yet reached"}`);
}

function checkCheckpointReached() {
	const checkpoint = checkpointLayouts[currentLevel];
	if (activeCheckpointId === checkpoint.id) return;
	const playerX = playerPosition.x + player.offsetWidth / 2;
	const playerY = worldSize.height - playerPosition.y - player.offsetHeight * .42;
	const checkpointX = worldSize.width * checkpoint.x;
	const checkpointY = worldSize.height * checkpoint.y;
	if (Math.hypot(playerX - checkpointX, playerY - checkpointY) > Math.min(worldSize.width, worldSize.height) * .065) return;

	activeCheckpointId = checkpoint.id;
	updateCheckpointElement();
	checkpointAnnouncement.textContent = `${checkpoint.label} reached. Your progress is saved on this device.`;
	gardenMessage.textContent = `${checkpoint.label} reached — progress saved.`;
	saveCheckpoint(checkpoint.id);
}

function isValidSavedProgress(progress) {
	return progress && progress.version === 1
		&& Number.isInteger(progress.level) && progress.level >= 1 && progress.level <= 3
		&& progress.position
		&& Number.isFinite(progress.position.x) && progress.position.x >= 0 && progress.position.x <= 1
		&& Number.isFinite(progress.position.y) && progress.position.y >= 0 && progress.position.y <= 1
		&& (progress.checkpointId === "level-entry" || progress.checkpointId === checkpointLayouts[progress.level].id)
		&& Number.isInteger(progress.health) && progress.health >= 1 && progress.health <= maximumHealth
		&& Number.isInteger(progress.score) && progress.score >= 0
		&& ["coin", "leaf", "seed"].every((type) =>
			Number.isInteger(progress.collectionCounts?.[type]) && progress.collectionCounts[type] >= 0
		)
		&& Array.isArray(progress.collectedIds) && progress.collectedIds.every((id) => typeof id === "string")
		&& Array.isArray(progress.leaves) && progress.leaves.every((leaf) =>
			leaf && Number.isFinite(leaf.x) && leaf.x >= 0 && leaf.x <= 1
			&& Number.isFinite(leaf.y) && leaf.y >= 0 && leaf.y <= 1
			&& typeof leaf.color === "string" && Number.isFinite(leaf.size)
		)
		&& Array.isArray(progress.crates) && progress.crates.every((crate) =>
			crate && Number.isFinite(crate.x) && crate.x >= 0 && crate.x <= 1
			&& Number.isFinite(crate.y) && crate.y >= 0 && crate.y <= 1
		)
		&& Array.isArray(progress.switches) && progress.switches.every((active) => typeof active === "boolean");
}

function showCheckpointStorageIssue(action, error) {
	checkpointStorageIssue = `Checkpoint ${action} failed. Progress will not persist after closing this page.`;
	quietNote.textContent = "Checkpoint storage is unavailable in this browser.";
	console.error(checkpointStorageIssue, error);
}

function readSavedProgress() {
	try {
		const serialized = window.localStorage.getItem(checkpointStorageKey);
		if (!serialized) return null;
		const progress = JSON.parse(serialized);
		if (!isValidSavedProgress(progress)) throw new Error("Saved checkpoint data is invalid.");
		return progress;
	} catch (error) {
		showCheckpointStorageIssue("could not be read", error);
		return null;
	}
}

function updateContinueButton() {
	continueButton.classList.toggle("hidden", !savedProgress);
	if (!savedProgress) return;
	continueLabel.textContent = `Continue · Level ${savedProgress.level}`;
}

function saveCheckpoint(checkpointId) {
	if (!playerPosition || !worldSize.width || !worldSize.height) return;
	const progress = {
		version: 1,
		level: currentLevel,
		checkpointId,
		position: {
			x: playerPosition.x / worldSize.width,
			y: playerPosition.y / worldSize.height
		},
		health: playerHealth,
		score: playerScore,
		collectionCounts: { ...collectionCounts },
		collectedIds: collectibles.filter((item) => item.collected).map((item) => item.id),
		leaves: leaves.map((leaf) => ({
			x: leaf.x / worldSize.width,
			y: leaf.y / worldSize.height,
			color: leaf.color,
			size: leaf.size
		})),
		crates: puzzleCrates.map((crate) => ({ x: crate.xRatio, y: crate.yRatio })),
		switches: puzzleSwitches.map((puzzleSwitch) => puzzleSwitch.active)
	};
	savedProgress = progress;
	updateContinueButton();
	try {
		window.localStorage.setItem(checkpointStorageKey, JSON.stringify(progress));
		checkpointStorageIssue = "";
		quietNote.textContent = "A quiet moment, made by you";
	} catch (error) {
		showCheckpointStorageIssue("could not be saved", error);
		gardenMessage.textContent = checkpointStorageIssue;
	}
}

function clearSavedProgress() {
	savedProgress = null;
	activeCheckpointId = "";
	checkpointStorageIssue = "";
	updateContinueButton();
	quietNote.textContent = "A quiet moment, made by you";
	try {
		window.localStorage.removeItem(checkpointStorageKey);
	} catch (error) {
		showCheckpointStorageIssue("could not be cleared", error);
	}
}

function restoreSavedProgress(progress) {
	currentLevel = progress.level;
	updateLevelPresentation();
	playerHealth = Math.max(1, Math.min(maximumHealth, Number(progress.health) || maximumHealth));
	playerScore = Math.max(0, Number(progress.score) || 0);
	collectionCounts = {
		coin: Math.max(0, Number(progress.collectionCounts?.coin) || 0),
		leaf: Math.max(0, Number(progress.collectionCounts?.leaf) || 0),
		seed: Math.max(0, Number(progress.collectionCounts?.seed) || 0)
	};
	leaves = Array.isArray(progress.leaves)
		? progress.leaves.filter((leaf) => Number.isFinite(leaf.x) && Number.isFinite(leaf.y))
			.map((leaf) => ({
				x: leaf.x * worldSize.width,
				y: leaf.y * worldSize.height,
				color: leafPalettes[currentPalette].includes(leaf.color) ? leaf.color : leafPalettes[currentPalette][0],
				size: Math.max(4, Math.min(20, Number(leaf.size) || 8))
			}))
		: [];
	collectibles = (Array.isArray(progress.collectedIds) ? progress.collectedIds : [])
		.map((id) => ({ id, collected: true }));
	renderCollectibles();
	const savedCrates = Array.isArray(progress.crates) ? progress.crates : [];
	puzzleCrates.forEach((crate, index) => {
		const savedCrate = savedCrates[index];
		if (!savedCrate || !Number.isFinite(savedCrate.x) || !Number.isFinite(savedCrate.y)) return;
		crate.xRatio = Math.max(.02, Math.min(.98, savedCrate.x));
		crate.yRatio = Math.max(.02, Math.min(.98, savedCrate.y));
	});
	const savedSwitches = Array.isArray(progress.switches) ? progress.switches : [];
	puzzleSwitches.forEach((puzzleSwitch, index) => {
		puzzleSwitch.active = savedSwitches[index] === true;
	});
	activeCheckpointId = progress.checkpointId;
	playerPosition = {
		x: progress.position.x * worldSize.width,
		y: progress.position.y * worldSize.height
	};
	updatePuzzleElements();
	updatePuzzleState(false);
	updateCheckpointElement();
	layoutPlayer();
	updateCollectionCounts();
	updateHealthDisplay();
	growthCount.textContent = `${leaves.length} ${leaves.length === 1 ? "leaf" : "leaves"} grown`;
	cameraPosition = getCameraTarget();
	renderCamera();
	drawBonsai();
	const checkpointLabel = checkpointLayouts[currentLevel].id === activeCheckpointId
		? checkpointLayouts[currentLevel].label
		: "the level entrance";
	gardenMessage.textContent = `Welcome back — resumed at ${checkpointLabel}.`;
}

function getPuzzleHint() {
	const crateCount = puzzleCrates.length;
	const switchCount = puzzleSwitches.length;
	return `Push ${crateCount > 1 ? "each block onto its glowing plate" : "the block onto its glowing plate"} and pull ${switchCount > 1 ? "both levers" : "the lever"} to open the garden door.`;
}

function getPuzzleDoorBounds() {
	const finish = getFinishPoint();
	const width = worldSize.width * .09;
	const height = worldSize.height * .16;
	return {
		left: finish.x - width / 2,
		right: finish.x + width / 2,
		top: finish.y - height,
		bottom: finish.y + 4
	};
}

function updatePuzzleElements() {
	const shortSide = Math.min(worldSize.width, worldSize.height);
	puzzlePlates.forEach((plate) => {
		plate.x = worldSize.width * plate.xRatio;
		plate.y = worldSize.height * plate.yRatio;
		plate.radius = shortSide * .032;
		plate.element.style.left = `${plate.x}px`;
		plate.element.style.top = `${plate.y}px`;
	});
	puzzleCrates.forEach((crate) => {
		crate.x = worldSize.width * crate.xRatio;
		crate.y = worldSize.height * crate.yRatio;
		crate.size = shortSide * crate.sizeRatio;
		crate.element.style.left = `${crate.x}px`;
		crate.element.style.top = `${crate.y}px`;
		crate.element.style.width = `${crate.size}px`;
		crate.element.style.height = `${crate.size}px`;
	});
	puzzleSwitches.forEach((puzzleSwitch) => {
		puzzleSwitch.x = worldSize.width * puzzleSwitch.xRatio;
		puzzleSwitch.y = worldSize.height * puzzleSwitch.yRatio;
		puzzleSwitch.element.style.left = `${puzzleSwitch.x}px`;
		puzzleSwitch.element.style.top = `${puzzleSwitch.y}px`;
		puzzleSwitch.element.classList.toggle("is-active", puzzleSwitch.active);
		puzzleSwitch.element.setAttribute("aria-pressed", String(puzzleSwitch.active));
	});
	if (puzzleDoorElement) {
		const door = getPuzzleDoorBounds();
		puzzleDoorElement.style.left = `${(door.left + door.right) / 2}px`;
		puzzleDoorElement.style.top = `${door.bottom - 2}px`;
		puzzleDoorElement.style.width = `${door.right - door.left}px`;
		puzzleDoorElement.style.height = `${door.bottom - door.top}px`;
		puzzleDoorElement.classList.toggle("is-open", puzzleDoorOpen);
		puzzleDoorElement.setAttribute("aria-label", puzzleDoorOpen ? "Garden door open" : "Garden door locked");
	}
}

function isCrateOnPlate(crate, plate) {
	return Math.hypot(crate.x - plate.x, crate.y - plate.y) <= plate.radius * .72;
}

function updatePuzzleState(showMessage = true) {
	puzzlePlates.forEach((plate, index) => {
		const pressed = Boolean(puzzleCrates[index] && isCrateOnPlate(puzzleCrates[index], plate));
		plate.element?.classList.toggle("is-pressed", pressed);
	});
	const platesPressed = puzzlePlates.every((plate, index) =>
		Boolean(puzzleCrates[index] && isCrateOnPlate(puzzleCrates[index], plate))
	);
	const switchesActive = puzzleSwitches.every((puzzleSwitch) => puzzleSwitch.active);
	const wasOpen = puzzleDoorOpen;
	puzzleDoorOpen = platesPressed && switchesActive;
	if (puzzleDoorElement) {
		puzzleDoorElement.classList.toggle("is-open", puzzleDoorOpen);
		puzzleDoorElement.setAttribute("aria-label", puzzleDoorOpen ? "Garden door open" : "Garden door locked");
	}
	if (!showMessage || wasOpen === puzzleDoorOpen) return;
	gardenMessage.textContent = puzzleDoorOpen
		? "The garden door swings open! Find the gate."
		: "The door closed. Set every plate and lever again to reopen it.";
}

function activatePuzzleSwitch(index, requireProximity = false) {
	if (playerHealth <= 0 || levelComplete) return;
	const puzzleSwitch = puzzleSwitches[index];
	if (!puzzleSwitch) return;
	if (requireProximity) {
		const playerX = playerPosition.x + player.offsetWidth / 2;
		const playerY = worldSize.height - playerPosition.y - player.offsetHeight / 2;
		if (Math.hypot(playerX - puzzleSwitch.x, playerY - puzzleSwitch.y) > Math.min(worldSize.width, worldSize.height) * .075) {
			gardenMessage.textContent = `Move closer to the ${puzzleSwitch.label.toLowerCase()} to pull it.`;
			return;
		}
	}
	puzzleSwitch.active = !puzzleSwitch.active;
	updatePuzzleElements();
	updatePuzzleState();
	if (!puzzleDoorOpen) {
		gardenMessage.textContent = puzzleSwitch.active
			? `${puzzleSwitch.label} is on. Set every block on its glowing plate.`
			: `${puzzleSwitch.label} is off.`;
	}
}

function crateAt(footprint) {
	return puzzleCrates.find((crate) => {
		const halfSize = crate.size / 2;
		return footprint.right > crate.x - halfSize && footprint.left < crate.x + halfSize
			&& footprint.bottom > crate.y - halfSize && footprint.top < crate.y + halfSize;
	});
}

function rectanglesOverlap(first, second) {
	return first.left < second.right && first.right > second.left
		&& first.top < second.bottom && first.bottom > second.top;
}

function canMoveCrate(crate, x, y, features) {
	const halfSize = crate.size / 2;
	const bounds = {
		left: x - halfSize,
		right: x + halfSize,
		top: y - halfSize,
		bottom: y + halfSize
	};
	if (bounds.left < 4 || bounds.right > worldSize.width - 4
		|| bounds.top < 4 || bounds.bottom > worldSize.height - 4
		|| isBlockedByPond(bounds, features)
		|| obstacleAt(bounds, features.obstacles)
		|| rectanglesOverlap(bounds, getPuzzleDoorBounds()) && !puzzleDoorOpen) return false;
	return !puzzleCrates.some((other) => {
		if (other === crate) return false;
		const otherHalf = other.size / 2;
		return rectanglesOverlap(bounds, {
			left: other.x - otherHalf,
			right: other.x + otherHalf,
			top: other.y - otherHalf,
			bottom: other.y + otherHalf
		});
	});
}

function tryPushCrate(footprint, deltaX, deltaY, features) {
	const crate = crateAt(footprint);
	if (!crate) return false;
	const nextX = crate.x + deltaX;
	const nextY = crate.y - deltaY;
	if (!canMoveCrate(crate, nextX, nextY, features)) return false;
	crate.x = nextX;
	crate.y = nextY;
	crate.xRatio = nextX / worldSize.width;
	crate.yRatio = nextY / worldSize.height;
	updatePuzzleElements();
	updatePuzzleState();
	return true;
}

function updateEnemyPositions() {
	enemies.forEach((enemy) => {
		const angle = enemyElapsed * enemy.speed + enemy.phase;
		enemy.previousX = enemy.x;
		enemy.x = worldSize.width * enemy.baseX + Math.sin(angle) * worldSize.width * enemy.rangeX;
		enemy.y = worldSize.height * enemy.baseY
			+ (enemy.type === "firefly"
				? Math.sin(angle * 1.65) * worldSize.height * enemy.rangeY
				: enemy.type === "moth"
					? Math.cos(angle * .8) * worldSize.height * enemy.rangeY
					: 0);
		enemy.element.style.left = `${enemy.x}px`;
		enemy.element.style.top = `${enemy.y}px`;
		enemy.element.classList.toggle("is-facing-left", enemy.x < enemy.previousX);
	});
}

function enemyTouchesPlayer(enemy) {
	const playerTop = worldSize.height - playerPosition.y - player.offsetHeight * .82;
	const footprint = {
		left: playerPosition.x + player.offsetWidth * .2,
		right: playerPosition.x + player.offsetWidth * .8,
		top: playerTop,
		bottom: worldSize.height - playerPosition.y - player.offsetHeight * .13
	};
	return rectangleIntersectsEllipse(footprint, {
		x: enemy.x,
		y: enemy.y,
		radiusX: enemyContactRadius,
		radiusY: enemyContactRadius
	});
}

function knockBackPlayer(enemy) {
	const playerCenterX = playerPosition.x + player.offsetWidth / 2;
	const playerCenterY = worldSize.height - playerPosition.y - player.offsetHeight / 2;
	let distanceX = playerCenterX - enemy.x;
	let distanceY = playerCenterY - enemy.y;
	const distance = Math.hypot(distanceX, distanceY);
	if (distance < .001) distanceX = enemy.previousX < enemy.x ? -1 : 1;
	const normalizedDistance = Math.hypot(distanceX, distanceY);
	distanceX /= normalizedDistance;
	distanceY /= normalizedDistance;

	const knockback = 28;
	const nextX = playerPosition.x + distanceX * knockback;
	const nextY = playerPosition.y - distanceY * knockback;
	if (checkPlayerPosition(nextX, nextY, { width: player.offsetWidth, height: player.offsetHeight }, terrainFeatures()).blocked) return;
	playerPosition = { x: nextX, y: nextY };
	layoutPlayer();
	startPlayerMovement();
}

function updateEnemyMovement(timestamp) {
	enemyFrame = 0;
	if (game.classList.contains("hidden") || document.hidden || levelComplete || playerHealth <= 0) {
		lastEnemyFrame = null;
		return;
	}

	const elapsed = lastEnemyFrame === null ? 0 : Math.min((timestamp - lastEnemyFrame) / 1000, .05);
	lastEnemyFrame = timestamp;
	if (!document.querySelector("dialog[open]")) {
		if (!document.body.classList.contains("motion-paused")) enemyElapsed += elapsed;
		updateEnemyPositions();
		const now = performance.now();
		if (now >= enemyContactUntil) {
			const touchingEnemy = enemies.find(enemyTouchesPlayer);
			if (touchingEnemy && now >= invulnerableUntil) {
				enemyContactUntil = now + enemyContactCooldown;
				takeDamage(`A ${touchingEnemy.label} bumped Moss.`);
				if (playerHealth > 0) knockBackPlayer(touchingEnemy);
			}
		}
	}
	if (playerHealth <= 0) return;
	enemyFrame = window.requestAnimationFrame(updateEnemyMovement);
}

function startEnemyMovement() {
	if (!enemyFrame && !document.hidden && !game.classList.contains("hidden") && !levelComplete && playerHealth > 0) {
		lastEnemyFrame = null;
		enemyFrame = window.requestAnimationFrame(updateEnemyMovement);
	}
}

function stopEnemyMovement() {
	if (enemyFrame) window.cancelAnimationFrame(enemyFrame);
	enemyFrame = 0;
	lastEnemyFrame = null;
}

updateHealthDisplay();

function pointInEllipse(x, y, ellipse, radiusX = ellipse.radiusX, radiusY = ellipse.radiusY) {
	const cosine = Math.cos(ellipse.angle || 0);
	const sine = Math.sin(ellipse.angle || 0);
	const offsetX = x - ellipse.x;
	const offsetY = y - ellipse.y;
	const localX = offsetX * cosine + offsetY * sine;
	const localY = -offsetX * sine + offsetY * cosine;
	return (localX / radiusX) ** 2 + (localY / radiusY) ** 2 <= 1;
}

function isOnPlatform(x, y, platforms = terrainFeatures().platforms) {
	return platforms.some((platform) => pointInEllipse(x, y, platform));
}

function getPlayerFootprint(x, bottomOffset, dimensions) {
	const { width, height } = dimensions;
	// The sprite has transparent padding, so collisions follow the visible feet rather than its full box.
	return {
		left: x + width * .2,
		right: x + width * .8,
		top: worldSize.height - bottomOffset - height * .2,
		bottom: worldSize.height - bottomOffset - height * .13
	};
}

function rectangleIntersectsEllipse(rectangle, ellipse, radiusX = ellipse.radiusX, radiusY = ellipse.radiusY) {
	if (ellipse.x >= rectangle.left && ellipse.x <= rectangle.right
		&& ellipse.y >= rectangle.top && ellipse.y <= rectangle.bottom) return true;

	const corners = [
		[rectangle.left, rectangle.top], [rectangle.right, rectangle.top],
		[rectangle.right, rectangle.bottom], [rectangle.left, rectangle.bottom]
	];
	if (corners.some(([x, y]) => pointInEllipse(x, y, ellipse, radiusX, radiusY))) return true;

	const cosine = Math.cos(ellipse.angle || 0);
	const sine = Math.sin(ellipse.angle || 0);
	const edges = [
		[0, 1], [1, 2], [2, 3], [3, 0]
	];
	return edges.some(([startIndex, endIndex]) => {
		const [startX, startY] = corners[startIndex];
		const [endX, endY] = corners[endIndex];
		const offsetX = startX - ellipse.x;
		const offsetY = startY - ellipse.y;
		const localStartX = (offsetX * cosine + offsetY * sine) / radiusX;
		const localStartY = (-offsetX * sine + offsetY * cosine) / radiusY;
		const edgeX = endX - startX;
		const edgeY = endY - startY;
		const localEdgeX = (edgeX * cosine + edgeY * sine) / radiusX;
		const localEdgeY = (-edgeX * sine + edgeY * cosine) / radiusY;
		const quadratic = localEdgeX ** 2 + localEdgeY ** 2;
		const linear = 2 * (localStartX * localEdgeX + localStartY * localEdgeY);
		const parameter = quadratic
			? Math.max(0, Math.min(1, -linear / (2 * quadratic)))
			: 0;
		return (localStartX + localEdgeX * parameter) ** 2
			+ (localStartY + localEdgeY * parameter) ** 2 <= 1;
	});
}

function isBlockedByPond(footprint, features) {
	const sampleSpacing = 2;
	const columns = Math.max(1, Math.ceil((footprint.right - footprint.left) / sampleSpacing));
	const rows = Math.max(1, Math.ceil((footprint.bottom - footprint.top) / sampleSpacing));

	for (const pond of features.ponds) {
		if (!rectangleIntersectsEllipse(footprint, pond)) continue;
		let foundWaterSample = false;
		for (let column = 0; column <= columns; column += 1) {
			const x = footprint.left + (footprint.right - footprint.left) * column / columns;
			for (let row = 0; row <= rows; row += 1) {
				const y = footprint.top + (footprint.bottom - footprint.top) * row / rows;
				if (!pointInEllipse(x, y, pond)) continue;
				foundWaterSample = true;
				if (!isOnPlatform(x, y, features.platforms)) return true;
			}
		}
		if (!foundWaterSample) return true;
	}
	return false;
}

function pointToSegmentDistanceSquared(x, y, startX, startY, endX, endY) {
	const segmentX = endX - startX;
	const segmentY = endY - startY;
	const lengthSquared = segmentX ** 2 + segmentY ** 2;
	const projection = lengthSquared
		? Math.max(0, Math.min(1, ((x - startX) * segmentX + (y - startY) * segmentY) / lengthSquared))
		: 0;
	return (x - (startX + projection * segmentX)) ** 2
		+ (y - (startY + projection * segmentY)) ** 2;
}

function segmentsIntersect(aX, aY, bX, bY, cX, cY, dX, dY) {
	const cross = (startX, startY, endX, endY, pointX, pointY) =>
		(endX - startX) * (pointY - startY) - (endY - startY) * (pointX - startX);
	const first = cross(aX, aY, bX, bY, cX, cY);
	const second = cross(aX, aY, bX, bY, dX, dY);
	const third = cross(cX, cY, dX, dY, aX, aY);
	const fourth = cross(cX, cY, dX, dY, bX, bY);
	return first * second <= 0 && third * fourth <= 0
		&& Math.max(Math.min(aX, bX), Math.min(cX, dX)) <= Math.min(Math.max(aX, bX), Math.max(cX, dX))
		&& Math.max(Math.min(aY, bY), Math.min(cY, dY)) <= Math.min(Math.max(aY, bY), Math.max(cY, dY));
}

function segmentDistanceSquared(aX, aY, bX, bY, cX, cY, dX, dY) {
	if (segmentsIntersect(aX, aY, bX, bY, cX, cY, dX, dY)) return 0;
	return Math.min(
		pointToSegmentDistanceSquared(aX, aY, cX, cY, dX, dY),
		pointToSegmentDistanceSquared(bX, bY, cX, cY, dX, dY),
		pointToSegmentDistanceSquared(cX, cY, aX, aY, bX, bY),
		pointToSegmentDistanceSquared(dX, dY, aX, aY, bX, bY)
	);
}

function lineCapsuleIntersectsRectangle(obstacle, rectangle) {
	const startX = obstacle.x - Math.cos(obstacle.angle) * obstacle.halfLength;
	const startY = obstacle.y - Math.sin(obstacle.angle) * obstacle.halfLength;
	const endX = obstacle.x + Math.cos(obstacle.angle) * obstacle.halfLength;
	const endY = obstacle.y + Math.sin(obstacle.angle) * obstacle.halfLength;
	if (startX >= rectangle.left && startX <= rectangle.right && startY >= rectangle.top && startY <= rectangle.bottom) return true;
	if (endX >= rectangle.left && endX <= rectangle.right && endY >= rectangle.top && endY <= rectangle.bottom) return true;

	const corners = [
		[rectangle.left, rectangle.top], [rectangle.right, rectangle.top],
		[rectangle.right, rectangle.bottom], [rectangle.left, rectangle.bottom]
	];
	const radiusSquared = obstacle.thickness ** 2;
	for (let index = 0; index < corners.length; index += 1) {
		const [startEdgeX, startEdgeY] = corners[index];
		const [endEdgeX, endEdgeY] = corners[(index + 1) % corners.length];
		if (segmentDistanceSquared(startX, startY, endX, endY, startEdgeX, startEdgeY, endEdgeX, endEdgeY) <= radiusSquared) return true;
	}
	return false;
}

function obstacleAt(footprint, obstacles = terrainFeatures().obstacles) {
	return obstacles.find((obstacle) => {
		if (obstacle.type === "log") return lineCapsuleIntersectsRectangle(obstacle, footprint);
		if (obstacle.type === "stump") return rectangleIntersectsEllipse(footprint, obstacle, obstacle.radius, obstacle.radius * .72);
		if (obstacle.type === "thorn") return rectangleIntersectsEllipse(footprint, obstacle, obstacle.radius * .96, obstacle.radius * .72);
		return rectangleIntersectsEllipse(footprint, {
			...obstacle,
			y: obstacle.y - obstacle.radius * .06
		}, obstacle.radius, obstacle.radius * .7);
	});
}

function checkPlayerPosition(x, bottomOffset, dimensions, features, ignoredCrate = null) {
	const { width, height } = dimensions;
	if (x < 4 || x + width > worldSize.width - 4
		|| bottomOffset < 4 || bottomOffset + height > worldSize.height - 4) {
		return { blocked: true, reason: "ground" };
	}

	const footprint = getPlayerFootprint(x, bottomOffset, dimensions);
	if (isBlockedByPond(footprint, features)) return { blocked: true, reason: "pond" };
	const obstacle = obstacleAt(footprint, features.obstacles);
	if (obstacle) return { blocked: true, reason: "obstacle", obstacle };
	if (!puzzleDoorOpen && rectanglesOverlap(footprint, getPuzzleDoorBounds())) {
		return { blocked: true, reason: "door" };
	}
	const crate = crateAt(footprint);
	if (crate && crate !== ignoredCrate) return { blocked: true, reason: "crate", crate };
	return { blocked: false, reason: "" };
}

function checkPlayerMove(x, bottomOffset, deltaX, deltaY, dimensions, features) {
	let result = checkPlayerPosition(x, bottomOffset, dimensions, features);
	if (result.reason === "crate") {
		const crate = result.crate;
		const footprint = getPlayerFootprint(x, bottomOffset, dimensions);
		if (tryPushCrate(footprint, deltaX, deltaY, features)) {
			result = checkPlayerPosition(x, bottomOffset, dimensions, features, crate);
		}
	}
	return result;
}

function collectNearbyItems(features) {
	const dimensions = { width: player.offsetWidth, height: player.offsetHeight };
	const footprint = getPlayerFootprint(playerPosition.x, playerPosition.y, dimensions);
	collectibles.forEach((item) => {
		if (item.collected || !rectangleIntersectsEllipse(footprint, item, item.radius, item.radius)) return;
		item.collected = true;
		collectionCounts[item.type] += 1;
		playerScore += collectiblePoints[item.type];
		playSoundEffect("collect");
		updateCollectionCounts();
		currentTerrain = "";
		const label = item.type === "coin" ? "golden coin" : item.type === "leaf" ? "garden leaf" : "glowing seed";
		const points = collectiblePoints[item.type];
		collectionAnnouncement.textContent = `Collected a ${label}. ${points} points. Total score: ${playerScore}.`;
		gardenMessage.textContent = `You found a ${label}! +${points} points`;
		item.element?.classList.add("is-collecting");
		window.setTimeout(() => item.element?.remove(), 480);
	});
}

function movePlayerBy(deltaX, deltaY) {
	if (playerHealth <= 0 || levelComplete) return;
	const previousX = playerPosition.x;
	const previousY = playerPosition.y;
	const dimensions = { width: player.offsetWidth, height: player.offsetHeight };
	const features = terrainFeatures();
	const stepCount = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaY) / 2));
	const stepX = deltaX / stepCount;
	const stepY = deltaY / stepCount;
	let blockedReason = "";
	let blockedObstacle = null;
	let damagingObstacle = null;

	for (let step = 0; step < stepCount; step += 1) {
		const diagonal = checkPlayerMove(
			playerPosition.x + stepX,
			playerPosition.y + stepY,
			stepX,
			stepY,
			dimensions,
			features
		);
		if (!diagonal.blocked) {
			playerPosition.x += stepX;
			playerPosition.y += stepY;
			collectNearbyItems(features);
			continue;
		}
		if (!blockedReason) {
			blockedReason = diagonal.reason;
			blockedObstacle = diagonal.obstacle || null;
		}
		if (diagonal.obstacle?.type === "thorn") damagingObstacle = diagonal.obstacle;

		const horizontal = checkPlayerMove(playerPosition.x + stepX, playerPosition.y, stepX, 0, dimensions, features);
		if (!horizontal.blocked) playerPosition.x += stepX;
		else if (!blockedReason) {
			blockedReason = horizontal.reason;
			blockedObstacle = horizontal.obstacle || null;
		}
		if (horizontal.obstacle?.type === "thorn") damagingObstacle = horizontal.obstacle;

		const vertical = checkPlayerMove(playerPosition.x, playerPosition.y + stepY, 0, stepY, dimensions, features);
		if (!vertical.blocked) playerPosition.y += stepY;
		else if (!blockedReason) {
			blockedReason = vertical.reason;
			blockedObstacle = vertical.obstacle || null;
		}
		if (vertical.obstacle?.type === "thorn") damagingObstacle = vertical.obstacle;
		collectNearbyItems(features);
	}
	layoutPlayer();
	if ((playerPosition.x !== previousX || playerPosition.y !== previousY) && performance.now() - lastFootstepAt >= 280) {
		playSoundEffect("step");
		lastFootstepAt = performance.now();
	}
	checkCheckpointReached();
	if (hasReachedFinish()) {
		completeLevel();
		return;
	}
	updateTerrainFeedback(blockedReason, blockedObstacle, features);
	if (damagingObstacle) takeDamage();
}

function getFinishPoint() {
	const config = levelConfigs[currentLevel];
	return {
		x: worldSize.width * config.finishX,
		y: worldSize.height * config.finishY,
		radiusX: worldSize.width * .055,
		radiusY: worldSize.height * .055
	};
}

function hasReachedFinish() {
	if (!puzzleDoorOpen) return false;
	const dimensions = { width: player.offsetWidth, height: player.offsetHeight };
	const footprint = getPlayerFootprint(playerPosition.x, playerPosition.y, dimensions);
	const finish = getFinishPoint();
	const footX = (footprint.left + footprint.right) / 2;
	const footY = (footprint.top + footprint.bottom) / 2;
	return rectangleIntersectsEllipse(footprint, finish)
		|| Math.hypot(footX - finish.x, footY - finish.y) <= Math.min(worldSize.width, worldSize.height) * .13 + 4;
}

function completeLevel() {
	if (levelComplete) return;
	levelComplete = true;
	playSoundEffect("complete");
	stopPlayerMovement();
	stopEnemyMovement();
	gardenHint.classList.add("hidden");
	completionEyebrow.textContent = `Level ${currentLevel} complete`;
	if (currentLevel < 3) {
		const nextLevel = currentLevel + 1;
		completionTitle.textContent = currentLevel === 1 ? "On to the next grove!" : "The final trail awaits!";
		completionCopy.textContent = currentLevel === 1
			? "The moonlit fernwood awaits."
			: "The sunstone sanctuary is just ahead.";
		continueLevelButton.textContent = `Continue to Level ${nextLevel}`;
		continueLevelButton.classList.remove("hidden");
		playAgainButton.classList.add("hidden");
		gardenMessage.textContent = `Level ${currentLevel} complete — onward to ${levelConfigs[nextLevel].name}!`;
	} else {
		completionTitle.textContent = "The garden is home!";
		completionCopy.textContent = "You reached the Sunstone Sanctuary and completed the journey.";
		continueLevelButton.classList.add("hidden");
		playAgainButton.classList.remove("hidden");
		playAgainButton.textContent = "Play again from Level 1";
		gardenMessage.textContent = "Journey complete — Moss has found the final sanctuary!";
	}
	levelCompletePanel.classList.remove("hidden");
	(currentLevel < 3 ? continueLevelButton : playAgainButton).focus({ preventScroll: true });
}

function updateLevelPresentation() {
	const config = levelConfigs[currentLevel];
	const label = `Level ${currentLevel} · ${config.name}`;
	levelEyebrow.textContent = label;
	levelFooter.textContent = label.toUpperCase();
	gameHeadingLead.textContent = config.headingLead;
	gameHeadingSubtitle.textContent = config.headingSubtitle;
	document.querySelector("#game-instructions").textContent = config.instructions;
	garden.setAttribute("aria-label", `${label}. ${config.instructions} Move with WASD, arrow keys, or the direction pad.`);
	garden.classList.toggle("garden--level-two", currentLevel === 2);
	garden.classList.toggle("garden--level-three", currentLevel === 3);
	gardenMessage.textContent = config.message;
	gardenHint.textContent = currentLevel === 3
		? "Push blocks to plates · pull levers · mind the thorns"
		: currentLevel === 2
			? "Push blocks to plates · pull levers · dodge thorns"
			: "Push block to plate · pull the lever · find the gate";
}

function enterLevel(level) {
	currentLevel = level;
	levelComplete = false;
	levelCompletePanel.classList.add("hidden");
	continueLevelButton.classList.add("hidden");
	playAgainButton.classList.add("hidden");
	updateLevelPresentation();
	currentTerrain = "";
	collectibles = [];
	playerPosition = undefined;
	renderCollectibles();
	renderEnemies();
	renderPuzzle();
	activeCheckpointId = "";
	renderCheckpoint();
	layoutPlayer();
	cameraPosition = getCameraTarget();
	renderCamera();
	drawBonsai();
	gardenMessage.textContent = getPuzzleHint();
	startEnemyMovement();
	saveCheckpoint("level-entry");
	garden.focus({ preventScroll: true });
}

function updateTerrainFeedback(blockedReason = "", nearbyObstacle = null, features = terrainFeatures()) {
	const dimensions = { width: player.offsetWidth, height: player.offsetHeight };
	const footprint = getPlayerFootprint(playerPosition.x, playerPosition.y, dimensions);
	const footX = (footprint.left + footprint.right) / 2;
	const footY = (footprint.top + footprint.bottom) / 2;
	const onPlatform = isOnPlatform(footX, footY, features.platforms);
	player.classList.toggle("is-on-platform", onPlatform);

	const nearPond = features.ponds.some((pond) =>
		rectangleIntersectsEllipse(footprint, pond, pond.radiusX * 1.18, pond.radiusY * 1.18)
	);
	const terrain = onPlatform
		? "On the stepping stones — carefully across."
		: nearbyObstacle
			? obstacleMessage(nearbyObstacle)
			: blockedReason === "door"
				? "The garden door is locked. Solve the switch-and-block puzzle."
				: blockedReason === "crate"
					? "Push the block in another direction to move it."
			: blockedReason === "pond" || nearPond
				? "Pond ahead — follow the stepping stones."
				: "";
	player.classList.toggle("near-pond", nearPond);
	player.classList.toggle("near-obstacle", Boolean(nearbyObstacle));
	if (terrain && terrain !== currentTerrain) gardenMessage.textContent = terrain;
	if (!terrain && currentTerrain) gardenMessage.textContent = "Every little leaf counts.";
	currentTerrain = terrain;
}

function obstacleMessage(obstacle) {
	if (obstacle.type === "log") return "A fallen log blocks the way — find a path around it.";
	if (obstacle.type === "thorn") return "Mind the brambles — take the clear path around.";
	if (obstacle.type === "boulder") return "A mossy boulder blocks the way — find a path around it.";
	return "A sturdy old stump is in the way — wander around it.";
}

function movePlayerStep(direction, distance = 20) {
	if (playerHealth <= 0 || levelComplete) return;
	layoutPlayer();
	const [horizontal, vertical] = movementVectors[direction];
	const magnitude = Math.hypot(horizontal, vertical);
	movePlayerBy(horizontal * distance / magnitude, vertical * distance / magnitude);
	if (horizontal < 0) player.classList.add("player--facing-left");
	if (horizontal > 0) player.classList.remove("player--facing-left");

	player.classList.add("is-walking");
	startPlayerMovement();
	window.clearTimeout(walkTimer);
	walkTimer = window.setTimeout(() => {
		if (!activeMovementDirections().size) player.classList.remove("is-walking");
	}, 180);
}

function updatePlayerMovement(timestamp) {
	movementFrame = 0;
	if (game.classList.contains("hidden") || levelComplete) {
		stopPlayerMovement();
		return;
	}
	const elapsed = lastMovementFrame === null ? 1 / 60 : Math.min((timestamp - lastMovementFrame) / 1000, .05);

	const directions = activeMovementDirections();
	if (!directions.size) {
		player.classList.remove("is-walking");
		lastMovementFrame = timestamp;
		if (updateCamera(elapsed)) {
			movementFrame = 0;
			lastMovementFrame = null;
			return;
		}
		movementFrame = window.requestAnimationFrame(updatePlayerMovement);
		return;
	}

	const [horizontal, vertical] = [...directions].reduce(
		([x, y], direction) => [x + movementVectors[direction][0], y + movementVectors[direction][1]],
		[0, 0]
	);
	const magnitude = Math.hypot(horizontal, vertical);
	if (!magnitude) {
		lastMovementFrame = timestamp;
		player.classList.remove("is-walking");
		updateCamera(elapsed);
		movementFrame = window.requestAnimationFrame(updatePlayerMovement);
		return;
	}

	if (horizontal < 0) player.classList.add("player--facing-left");
	if (horizontal > 0) player.classList.remove("player--facing-left");
	player.classList.add("is-walking");

	const distance = movementSpeed * elapsed / magnitude;
	movePlayerBy(horizontal * distance, vertical * distance);
	updateCamera(elapsed);
	lastMovementFrame = timestamp;
	movementFrame = window.requestAnimationFrame(updatePlayerMovement);
}

function startPlayerMovement() {
	if (!movementFrame) movementFrame = window.requestAnimationFrame(updatePlayerMovement);
}

function stopPlayerMovement() {
	heldKeys.clear();
	heldPadDirections.clear();
	if (movementFrame) window.cancelAnimationFrame(movementFrame);
	movementFrame = 0;
	lastMovementFrame = null;
	player.classList.remove("is-walking");
}

function handleMovementKeyDown(event) {
	if (event.code === "Space" && event.target.closest(".puzzle-switch")) return;
	if ((event.code === "KeyE" || event.code === "Space") && !event.repeat
		&& playerHealth > 0 && !levelComplete && !game.classList.contains("hidden")
		&& !document.querySelector("dialog[open]")) {
		event.preventDefault();
		const playerX = playerPosition.x + player.offsetWidth / 2;
		const playerY = worldSize.height - playerPosition.y - player.offsetHeight / 2;
		const range = Math.min(worldSize.width, worldSize.height) * .075;
		const nearbySwitch = puzzleSwitches
			.map((puzzleSwitch, index) => ({
				index,
				distance: Math.hypot(playerX - puzzleSwitch.x, playerY - puzzleSwitch.y)
			}))
			.filter(({ distance }) => distance <= range)
			.sort((first, second) => first.distance - second.distance)[0];
		if (nearbySwitch) activatePuzzleSwitch(nearbySwitch.index, true);
		else gardenMessage.textContent = "Move closer to a lever, then press E to pull it.";
		return;
	}
	const direction = movementKeys[event.code];
	if (!direction || playerHealth <= 0 || levelComplete || game.classList.contains("hidden") || document.querySelector("dialog[open]")) return;
	if (event.target.closest("input, select, textarea, [contenteditable='true']")) return;

	event.preventDefault();
	heldKeys.add(event.code);
	startPlayerMovement();
}

function handleMovementKeyUp(event) {
	if (!movementKeys[event.code]) return;
	heldKeys.delete(event.code);
}

function resizeCanvas() {
	const bounds = garden.getBoundingClientRect();
	if (!bounds.width || !bounds.height) return;
	worldSize = {
		width: Math.round(bounds.width * 3),
		height: Math.round(bounds.height * 3)
	};
	world.style.width = `${worldSize.width}px`;
	world.style.height = `${worldSize.height}px`;
	canvas.style.width = `${worldSize.width}px`;
	canvas.style.height = `${worldSize.height}px`;
	const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
	canvas.width = Math.round(worldSize.width * pixelRatio);
	canvas.height = Math.round(worldSize.height * pixelRatio);
	context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	renderCollectibles();
	renderEnemies(false);
	if (puzzleDoorElement) renderPuzzle(false);
	if (checkpointElement) updateCheckpointElement();
	updateCollectionCounts();
	layoutPlayer();
	if (!cameraPosition) cameraPosition = getCameraTarget();
	else {
		cameraPosition.x = Math.min(cameraPosition.x, worldSize.width - garden.clientWidth);
		cameraPosition.y = Math.min(cameraPosition.y, worldSize.height - garden.clientHeight);
	}
	renderCamera();
	drawBonsai();
	startPlayerMovement();
}

function drawEnvironment() {
	const width = worldSize.width;
	const height = worldSize.height;
	const random = createGardenRandom(4172);

	if (currentLevel === 3) {
		drawSunstoneEnvironment(width, height, random);
		return;
	}
	if (currentLevel === 2) {
		drawMoonlitEnvironment(width, height, random);
		return;
	}

	context.save();
	context.globalAlpha = .14;
	context.fillStyle = "#f4edd4";
	context.beginPath();
	context.ellipse(width * .18, height * .21, width * .18, height * .11, -.15, 0, Math.PI * 2);
	context.ellipse(width * .78, height * .72, width * .24, height * .14, .12, 0, Math.PI * 2);
	context.fill();
	context.globalAlpha = .11;
	context.fillStyle = "#71845d";
	context.beginPath();
	context.ellipse(width * .68, height * .22, width * .3, height * .12, -.08, 0, Math.PI * 2);
	context.ellipse(width * .14, height * .82, width * .27, height * .12, .08, 0, Math.PI * 2);
	context.fill();
	context.restore();

	drawTerrainAreas(width, height);
	drawGardenPath(width, height);
	drawPonds();

	const trees = [
		[.07, .62, .58], [.15, .34, .45], [.28, .17, .42], [.5, .12, .48],
		[.72, .18, .46], [.87, .34, .55], [.98, .75, .44], [.74, .9, .5],
		[.42, .88, .45], [.1, .88, .5]
	];
	trees.forEach(([x, y, size], index) => {
		drawGardenTree(width * x, height * y, size * Math.min(width, height) * .26, index);
	});

	drawGardenPlants(width, height, random);
	drawGardenRocks(width, height, random);
	drawGardenFlowers(width, height, random);
	drawGrassTufts(width, height, random);
	drawForestMushrooms(width, height, random);
	drawGardenObstacles();
	drawSteppingPlatforms();
	drawFinishPoint();
}

function drawMoonlitEnvironment(width, height, random) {
	const moonlight = context.createRadialGradient(
		width * .82, height * .13, 2,
		width * .82, height * .13, width * .34
	);
	moonlight.addColorStop(0, "rgba(224, 222, 187, .5)");
	moonlight.addColorStop(1, "rgba(224, 222, 187, 0)");
	context.fillStyle = moonlight;
	context.fillRect(0, 0, width, height);

	context.save();
	context.globalAlpha = .15;
	context.fillStyle = "#d8ddc0";
	context.beginPath();
	context.ellipse(width * .26, height * .35, width * .28, height * .08, -.12, 0, Math.PI * 2);
	context.ellipse(width * .74, height * .65, width * .33, height * .07, .08, 0, Math.PI * 2);
	context.fill();
	context.restore();

	drawTerrainAreas(width, height);
	drawGardenPath(width, height);
	drawPonds();

	const trees = [
		[.04, .52, .66], [.14, .26, .54], [.27, .18, .46], [.42, .24, .52],
		[.58, .16, .48], [.72, .24, .58], [.88, .2, .62], [.98, .42, .7],
		[.9, .88, .55], [.62, .92, .56], [.34, .92, .58], [.1, .84, .64]
	];
	trees.forEach(([x, y, size], index) => {
		drawPineTree(width * x, height * y, size * Math.min(width, height) * .3, index);
	});

	drawGardenPlants(width, height, random);
	drawGardenRocks(width, height, random);
	drawGardenFlowers(width, height, random);
	drawGrassTufts(width, height, random);
	drawForestMushrooms(width, height, random);
	drawFireflies(width, height, random);
	drawGardenObstacles();
	drawSteppingPlatforms();
	drawFinishPoint();
}

function drawSunstoneEnvironment(width, height, random) {
	const sunrise = context.createRadialGradient(
		width * .78, height * .12, 2,
		width * .78, height * .12, width * .42
	);
	sunrise.addColorStop(0, "rgba(255, 215, 143, .58)");
	sunrise.addColorStop(.42, "rgba(222, 151, 105, .2)");
	sunrise.addColorStop(1, "rgba(222, 151, 105, 0)");
	context.fillStyle = sunrise;
	context.fillRect(0, 0, width, height);

	context.save();
	context.globalAlpha = .38;
	context.fillStyle = "#b87561";
	context.beginPath();
	context.moveTo(0, height * .34);
	context.lineTo(width * .13, height * .13);
	context.lineTo(width * .27, height * .36);
	context.lineTo(width * .43, height * .1);
	context.lineTo(width * .58, height * .33);
	context.lineTo(width * .76, height * .08);
	context.lineTo(width, height * .3);
	context.lineTo(width, height * .48);
	context.lineTo(0, height * .48);
	context.closePath();
	context.fill();
	context.globalAlpha = .22;
	context.fillStyle = "#795e59";
	context.beginPath();
	context.moveTo(0, height * .48);
	context.lineTo(width * .21, height * .27);
	context.lineTo(width * .4, height * .48);
	context.lineTo(width * .65, height * .22);
	context.lineTo(width * .87, height * .47);
	context.lineTo(width, height * .34);
	context.lineTo(width, height * .58);
	context.lineTo(0, height * .58);
	context.closePath();
	context.fill();
	context.restore();

	drawTerrainAreas(width, height);
	drawGardenPath(width, height);
	drawPonds();

	const trees = [
		[.02, .55, .62], [.12, .38, .52], [.24, .2, .46], [.42, .16, .52],
		[.59, .2, .48], [.78, .16, .55], [.96, .45, .68],
		[.93, .88, .56], [.73, .94, .5], [.48, .9, .55], [.22, .94, .6], [.04, .84, .56]
	];
	trees.forEach(([x, y, size], index) => {
		drawAutumnTree(width * x, height * y, size * Math.min(width, height) * .28, index);
	});

	drawGardenPlants(width, height, random);
	drawGardenRocks(width, height, random);
	drawGardenFlowers(width, height, random);
	drawGrassTufts(width, height, random);
	drawForestMushrooms(width, height, random);
	drawFallingPetals(width, height, random);
	drawGardenObstacles();
	drawSteppingPlatforms();
	drawFinishPoint();
}

function drawFallingPetals(width, height, random) {
	const petalColors = ["#f3d9b0", "#e7a28a", "#d48772", "#f0c77e"];
	for (let index = 0; index < 64; index += 1) {
		const x = width * (.025 + random() * .95);
		const y = height * (.05 + random() * .9);
		const size = 2 + random() * 3;
		context.save();
		context.globalAlpha = .62;
		context.fillStyle = petalColors[Math.floor(random() * petalColors.length)];
		context.beginPath();
		context.ellipse(x, y, size, size * .52, random() * Math.PI, 0, Math.PI * 2);
		context.fill();
		context.restore();
	}
}

function drawAutumnTree(x, baseY, size, index) {
	const colors = ["#bd7753", "#d18b58", "#bd9460", "#9d6957"];
	const crown = colors[index % colors.length];
	const trunkWidth = Math.max(5, size * .1);
	context.save();
	context.globalAlpha = .17;
	context.fillStyle = "#493c38";
	context.beginPath();
	context.ellipse(x, baseY + size * .03, size * .45, size * .09, 0, 0, Math.PI * 2);
	context.fill();
	context.globalAlpha = 1;
	context.strokeStyle = "#6b503e";
	context.lineWidth = trunkWidth;
	context.lineCap = "round";
	context.beginPath();
	context.moveTo(x, baseY);
	context.bezierCurveTo(x + size * .03, baseY - size * .36, x - size * .08, baseY - size * .62, x, baseY - size * .84);
	context.moveTo(x, baseY - size * .55);
	context.lineTo(x - size * .32, baseY - size * .83);
	context.moveTo(x, baseY - size * .63);
	context.lineTo(x + size * .33, baseY - size * .9);
	context.stroke();
	for (let leaf = 0; leaf < 8; leaf += 1) {
		const angle = leaf * Math.PI * 2 / 8;
		const leafX = x + Math.cos(angle) * size * (.22 + (leaf % 2) * .08);
		const leafY = baseY - size * (.78 + Math.sin(angle) * .13);
		context.fillStyle = leaf % 3 ? crown : "#e2ad68";
		context.beginPath();
		context.ellipse(leafX, leafY, size * .25, size * .19, angle * .35, 0, Math.PI * 2);
		context.fill();
	}
	context.restore();
}

function drawFireflies(width, height, random) {
	context.save();
	for (let index = 0; index < 34; index += 1) {
		const x = width * (.04 + random() * .92);
		const y = height * (.08 + random() * .84);
		if (isWaterPoint(x, y)) continue;
		const radius = 1.5 + random() * 2.2;
		const glow = context.createRadialGradient(x, y, 0, x, y, radius * 4);
		glow.addColorStop(0, "rgba(246, 225, 148, .9)");
		glow.addColorStop(1, "rgba(246, 225, 148, 0)");
		context.fillStyle = glow;
		context.beginPath();
		context.arc(x, y, radius * 4, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = "#fff1b1";
		context.beginPath();
		context.arc(x, y, radius * .55, 0, Math.PI * 2);
		context.fill();
	}
	context.restore();
}

function drawTerrainAreas(width, height) {
	const areas = currentLevel === 3
		? [
			{ x: .18, y: .73, rx: .16, ry: .12, color: "rgba(197, 138, 91, .2)" },
			{ x: .43, y: .55, rx: .17, ry: .13, color: "rgba(183, 117, 84, .19)" },
			{ x: .69, y: .39, rx: .16, ry: .12, color: "rgba(200, 151, 91, .2)" },
			{ x: .87, y: .23, rx: .12, ry: .09, color: "rgba(227, 188, 120, .2)" }
		]
		: currentLevel === 2
		? [
			{ x: .22, y: .54, rx: .17, ry: .13, color: "rgba(100, 133, 119, .24)" },
			{ x: .48, y: .4, rx: .2, ry: .16, color: "rgba(79, 119, 111, .2)" },
			{ x: .79, y: .53, rx: .18, ry: .13, color: "rgba(112, 127, 105, .22)" },
			{ x: .56, y: .79, rx: .15, ry: .1, color: "rgba(79, 119, 111, .17)" }
		]
		: [
			{ x: .23, y: .2, rx: .18, ry: .12, color: "rgba(132, 151, 105, .2)" },
			{ x: .44, y: .55, rx: .2, ry: .17, color: "rgba(114, 139, 93, .18)" },
			{ x: .82, y: .81, rx: .19, ry: .12, color: "rgba(174, 159, 117, .18)" },
			{ x: .12, y: .72, rx: .13, ry: .1, color: "rgba(153, 165, 121, .18)" }
		];
	areas.forEach((area, index) => {
		const x = width * area.x;
		const y = height * area.y;
		context.save();
		context.fillStyle = area.color;
		context.beginPath();
		context.ellipse(x, y, width * area.rx, height * area.ry, index % 2 ? -.16 : .12, 0, Math.PI * 2);
		context.fill();
		context.strokeStyle = "rgba(95, 119, 80, .12)";
		context.lineWidth = Math.max(2, Math.min(width, height) * .006);
		context.stroke();
		context.restore();
	});

	const cloverGlades = currentLevel === 3
		? [[.2, .72, .1, .07], [.51, .51, .11, .07], [.76, .35, .09, .06]]
		: currentLevel === 2
			? [[.18, .64, .1, .08], [.52, .33, .13, .07], [.77, .48, .1, .06]]
			: [[.2, .47, .09, .07], [.49, .15, .12, .06], [.61, .8, .1, .055]];
	cloverGlades.forEach(([x, y, rx, ry]) => {
		context.save();
		context.globalAlpha = .17;
		context.fillStyle = "#71845d";
		context.beginPath();
		context.ellipse(width * x, height * y, width * rx, height * ry, .08, 0, Math.PI * 2);
		context.fill();
		context.restore();
	});
}

function isWaterPoint(x, y) {
	const layouts = currentLevel === 3
		? levelThreePondLayouts
		: currentLevel === 2 ? levelTwoPondLayouts : pondLayouts;
	return layouts.some((pond) => {
		const dx = (x - worldSize.width * pond.x) / (worldSize.width * pond.radiusX);
		const dy = (y - worldSize.height * pond.y) / (worldSize.height * pond.radiusY);
		return dx * dx + dy * dy < 1;
	});
}

function drawPonds() {
	const { ponds } = terrainFeatures();
	ponds.forEach((pond, index) => {
		context.save();
		context.fillStyle = "rgba(65, 81, 61, .16)";
		context.beginPath();
		context.ellipse(pond.x, pond.y + pond.radiusY * .13, pond.radiusX * 1.08, pond.radiusY * 1.08, 0, 0, Math.PI * 2);
		context.fill();

		context.fillStyle = currentLevel === 2 ? "#526d69" : currentLevel === 3 ? "#997a62" : "#99a27e";
		context.beginPath();
		context.ellipse(pond.x, pond.y, pond.radiusX * 1.08, pond.radiusY * 1.1, 0, 0, Math.PI * 2);
		context.fill();

		const water = context.createRadialGradient(
			pond.x - pond.radiusX * .3, pond.y - pond.radiusY * .36, 2,
			pond.x, pond.y, Math.max(pond.radiusX, pond.radiusY)
		);
		water.addColorStop(0, currentLevel === 2 ? "#a5c1b4" : currentLevel === 3 ? "#e5c28c" : "#b8d1c0");
		water.addColorStop(.62, currentLevel === 2 ? "#668f88" : currentLevel === 3 ? "#a77a67" : "#85aaa0");
		water.addColorStop(1, currentLevel === 2 ? "#405f62" : currentLevel === 3 ? "#75575a" : "#668d84");
		context.fillStyle = water;
		context.beginPath();
		context.ellipse(pond.x, pond.y, pond.radiusX, pond.radiusY, 0, 0, Math.PI * 2);
		context.fill();

		context.strokeStyle = "rgba(238, 239, 209, .58)";
		context.lineWidth = Math.max(2, pond.radiusY * .035);
		context.beginPath();
		context.ellipse(pond.x, pond.y, pond.radiusX * .86, pond.radiusY * .78, -.08, .12, Math.PI * .83);
		context.stroke();
		context.beginPath();
		context.ellipse(pond.x + pond.radiusX * .16, pond.y + pond.radiusY * .1, pond.radiusX * .46, pond.radiusY * .28, .12, .2, Math.PI * .88);
		context.stroke();

		drawLilyPad(pond.x - pond.radiusX * .42, pond.y - pond.radiusY * .16, pond.radiusX * .16, "#758f67");
		drawLilyPad(pond.x + pond.radiusX * .4, pond.y + pond.radiusY * .32, pond.radiusX * .12, "#87986a");
		if (!index) drawLilyPad(pond.x + pond.radiusX * .06, pond.y - pond.radiusY * .55, pond.radiusX * .1, "#84996e");
		context.restore();
	});
}

function drawLilyPad(x, y, size, color) {
	context.fillStyle = color;
	context.beginPath();
	context.moveTo(x, y);
	context.arc(x, y, size, .38, Math.PI * 1.82);
	context.closePath();
	context.fill();
	context.strokeStyle = "rgba(232, 235, 199, .5)";
	context.lineWidth = Math.max(1, size * .08);
	context.beginPath();
	context.moveTo(x, y);
	context.lineTo(x + size * .85, y - size * .52);
	context.stroke();
}

function drawSteppingPlatforms() {
	const { platforms } = terrainFeatures();
	platforms.forEach((platform, index) => {
		context.save();
		context.fillStyle = "rgba(55, 66, 52, .22)";
		context.beginPath();
		context.ellipse(platform.x, platform.y + platform.radiusY * .3, platform.radiusX * 1.06, platform.radiusY * 1.05, -.08, 0, Math.PI * 2);
		context.fill();

		context.fillStyle = index % 3 === 0 ? "#7a806e" : "#8a8c77";
		context.beginPath();
		context.ellipse(platform.x, platform.y, platform.radiusX, platform.radiusY, -.08, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = index % 2 ? "#b9b49b" : "#c3bca1";
		context.beginPath();
		context.ellipse(platform.x, platform.y - platform.radiusY * .2, platform.radiusX * .88, platform.radiusY * .77, -.08, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = "rgba(103, 128, 86, .65)";
		context.beginPath();
		context.ellipse(platform.x - platform.radiusX * .34, platform.y - platform.radiusY * .24, platform.radiusX * .2, platform.radiusY * .1, -.3, 0, Math.PI * 2);
		context.ellipse(platform.x + platform.radiusX * .27, platform.y + platform.radiusY * .28, platform.radiusX * .14, platform.radiusY * .08, .3, 0, Math.PI * 2);
		context.fill();
		context.restore();
	});
}

function drawGardenObstacles() {
	const { obstacles } = terrainFeatures();
	obstacles.forEach((obstacle) => {
		context.save();
		context.fillStyle = "rgba(43, 57, 42, .2)";
		context.beginPath();
		if (obstacle.type === "log") {
			context.ellipse(obstacle.x, obstacle.y + obstacle.thickness * .8, obstacle.halfLength * 1.08, obstacle.thickness * 1.1, obstacle.angle, 0, Math.PI * 2);
		} else {
			context.ellipse(obstacle.x, obstacle.y + obstacle.radius * .58, obstacle.radius * 1.12, obstacle.radius * .48, 0, 0, Math.PI * 2);
		}
		context.fill();

		if (obstacle.type === "log") {
			context.translate(obstacle.x, obstacle.y);
			context.rotate(obstacle.angle);
			context.lineCap = "round";
			context.strokeStyle = "#70543b";
			context.lineWidth = obstacle.thickness * 2;
			context.beginPath();
			context.moveTo(-obstacle.halfLength, 0);
			context.lineTo(obstacle.halfLength, 0);
			context.stroke();
			context.strokeStyle = "#a77a4e";
			context.lineWidth = obstacle.thickness * 1.35;
			context.beginPath();
			context.moveTo(-obstacle.halfLength * .86, -obstacle.thickness * .22);
			context.lineTo(obstacle.halfLength * .82, -obstacle.thickness * .22);
			context.stroke();
			for (const end of [-1, 1]) {
				context.fillStyle = "#c59b69";
				context.beginPath();
				context.ellipse(end * obstacle.halfLength, 0, obstacle.thickness * .55, obstacle.thickness * .9, 0, 0, Math.PI * 2);
				context.fill();
				context.strokeStyle = "#8b6846";
				context.lineWidth = Math.max(1, obstacle.thickness * .08);
				context.beginPath();
				context.ellipse(end * obstacle.halfLength, 0, obstacle.thickness * .3, obstacle.thickness * .54, 0, 0, Math.PI * 2);
				context.stroke();
			}
		} else if (obstacle.type === "thorn") {
			context.fillStyle = "#536f4c";
			for (let leaf = 0; leaf < 8; leaf += 1) {
				const angle = leaf * Math.PI / 4;
				context.beginPath();
				context.ellipse(
					obstacle.x + Math.cos(angle) * obstacle.radius * .48,
					obstacle.y + Math.sin(angle) * obstacle.radius * .42,
					obstacle.radius * .48,
					obstacle.radius * .3,
					angle,
					0,
					Math.PI * 2
				);
				context.fill();
			}
			context.strokeStyle = "#b8aa78";
			context.lineWidth = Math.max(1.5, obstacle.radius * .06);
			for (let thorn = 0; thorn < 6; thorn += 1) {
				const angle = thorn * Math.PI / 3;
				const startX = obstacle.x + Math.cos(angle) * obstacle.radius * .24;
				const startY = obstacle.y + Math.sin(angle) * obstacle.radius * .2;
				context.beginPath();
				context.moveTo(startX, startY);
				context.lineTo(startX + Math.cos(angle) * obstacle.radius * .48, startY + Math.sin(angle) * obstacle.radius * .48);
				context.stroke();
			}
		} else if (obstacle.type === "stump") {
			context.fillStyle = "#795c3f";
			context.beginPath();
			context.ellipse(obstacle.x, obstacle.y, obstacle.radius, obstacle.radius * .72, 0, 0, Math.PI * 2);
			context.fill();
			context.fillStyle = "#ba9667";
			context.beginPath();
			context.ellipse(obstacle.x, obstacle.y - obstacle.radius * .12, obstacle.radius * .84, obstacle.radius * .58, 0, 0, Math.PI * 2);
			context.fill();
			context.strokeStyle = "#8f704d";
			context.lineWidth = Math.max(1, obstacle.radius * .055);
			context.beginPath();
			context.ellipse(obstacle.x, obstacle.y - obstacle.radius * .12, obstacle.radius * .5, obstacle.radius * .32, 0, 0, Math.PI * 2);
			context.stroke();
		} else {
			context.fillStyle = "#87917c";
			context.beginPath();
			context.moveTo(obstacle.x - obstacle.radius, obstacle.y + obstacle.radius * .26);
			context.quadraticCurveTo(obstacle.x - obstacle.radius * .83, obstacle.y - obstacle.radius * .64, obstacle.x - obstacle.radius * .18, obstacle.y - obstacle.radius * .68);
			context.quadraticCurveTo(obstacle.x + obstacle.radius * .76, obstacle.y - obstacle.radius * .76, obstacle.x + obstacle.radius, obstacle.y + obstacle.radius * .18);
			context.quadraticCurveTo(obstacle.x + obstacle.radius * .42, obstacle.y + obstacle.radius * .64, obstacle.x - obstacle.radius, obstacle.y + obstacle.radius * .26);
			context.fill();
			context.fillStyle = "rgba(235, 232, 207, .62)";
			context.beginPath();
			context.ellipse(obstacle.x - obstacle.radius * .25, obstacle.y - obstacle.radius * .32, obstacle.radius * .3, obstacle.radius * .12, -.3, 0, Math.PI * 2);
			context.fill();
		}
		context.restore();
	});
}

function createGardenRandom(seed) {
	let state = seed;
	return () => {
		state = (state * 16807) % 2147483647;
		return (state - 1) / 2147483646;
	};
}

function drawGardenPath(width, height) {
	context.save();
	context.lineCap = "round";
	context.lineJoin = "round";
	context.beginPath();
	if (currentLevel === 3) {
		context.moveTo(width * -.04, height * .78);
		context.bezierCurveTo(width * .13, height * .78, width * .19, height * .73, width * .29, height * .67);
		context.bezierCurveTo(width * .39, height * .61, width * .43, height * .56, width * .53, height * .55);
		context.bezierCurveTo(width * .64, height * .54, width * .67, height * .41, width * .76, height * .37);
		context.bezierCurveTo(width * .84, height * .34, width * .88, height * .26, width * 1.04, height * .24);
		context.strokeStyle = "rgba(110, 75, 58, .2)";
		context.lineWidth = Math.max(62, width * .068);
	} else if (currentLevel === 2) {
		context.moveTo(width * -.04, height * .72);
		context.bezierCurveTo(width * .15, height * .72, width * .18, height * .65, width * .34, height * .64);
		context.bezierCurveTo(width * .48, height * .63, width * .48, height * .48, width * .62, height * .46);
		context.bezierCurveTo(width * .76, height * .43, width * .8, height * .58, width * 1.04, height * .5);
		context.strokeStyle = "rgba(45, 70, 67, .22)";
		context.lineWidth = Math.max(62, width * .068);
	} else {
		context.moveTo(width * -.04, height * .58);
		context.bezierCurveTo(width * .18, height * .58, width * .22, height * .52, width * .38, height * .56);
		context.bezierCurveTo(width * .53, height * .61, width * .59, height * .65, width * .72, height * .59);
		context.bezierCurveTo(width * .83, height * .54, width * .88, height * .58, width * 1.04, height * .58);
		context.strokeStyle = "rgba(113, 104, 75, .12)";
		context.lineWidth = Math.max(58, width * .062);
	}
	context.stroke();
	context.strokeStyle = currentLevel === 3
		? "rgba(255, 218, 164, .34)"
		: currentLevel === 2
			? "rgba(205, 208, 170, .26)"
			: "rgba(241, 228, 190, .32)";
	context.lineWidth = Math.max(46, width * (currentLevel === 2 || currentLevel === 3 ? .052 : .05));
	context.stroke();
	context.restore();
}

function drawFinishPoint() {
	const { x, y } = getFinishPoint();
	if (currentLevel === 3) {
		drawFinalSanctuary(x, y);
		return;
	}
	const gateWidth = worldSize.width * .075;
	const gateHeight = worldSize.height * .17;
	const top = y - gateHeight;
	const postWidth = gateWidth * .12;

	context.save();
	context.fillStyle = "rgba(47, 62, 42, .2)";
	context.beginPath();
	context.ellipse(x, y + gateHeight * .025, gateWidth * .62, gateHeight * .09, 0, 0, Math.PI * 2);
	context.fill();

	const gateColor = currentLevel === 2 ? "#635344" : "#79583d";
	context.fillStyle = gateColor;
	context.fillRect(x - gateWidth * .48, top + gateHeight * .22, postWidth, gateHeight * .78);
	context.fillRect(x + gateWidth * .36, top + gateHeight * .22, postWidth, gateHeight * .78);
	context.strokeStyle = gateColor;
	context.lineWidth = postWidth;
	context.lineCap = "round";
	context.beginPath();
	context.moveTo(x - gateWidth * .42, top + gateHeight * .28);
	context.bezierCurveTo(x - gateWidth * .4, top - gateHeight * .04, x + gateWidth * .4, top - gateHeight * .04, x + gateWidth * .42, top + gateHeight * .28);
	context.stroke();

	for (let leaf = 0; leaf < 9; leaf += 1) {
		const angle = Math.PI + leaf * Math.PI / 8;
		const leafX = x + Math.cos(angle) * gateWidth * .42;
		const leafY = top + gateHeight * .28 + Math.sin(angle) * gateHeight * .28;
		context.fillStyle = leaf % 2 ? "#71875b" : "#829665";
		context.beginPath();
		context.ellipse(leafX, leafY, gateWidth * .095, gateWidth * .045, angle, 0, Math.PI * 2);
		context.fill();
	}

	const signWidth = gateWidth * .64;
	const signHeight = gateHeight * .16;
	context.fillStyle = "#f2e7c7";
	context.strokeStyle = "#79583d";
	context.lineWidth = Math.max(2, postWidth * .12);
	context.beginPath();
	context.roundRect(x - signWidth / 2, top + gateHeight * .2, signWidth, signHeight, signHeight * .2);
	context.fill();
	context.stroke();
	context.fillStyle = "#405c43";
	context.font = `700 ${Math.max(11, gateWidth * .13)}px "DM Sans", sans-serif`;
	context.textAlign = "center";
	context.textBaseline = "middle";
	context.fillText("FINISH", x, top + gateHeight * .28);
	if (currentLevel === 2) {
		const lanternX = x;
		const lanternY = top + gateHeight * .48;
		const lanternGlow = context.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, gateWidth * .4);
		lanternGlow.addColorStop(0, "rgba(255, 224, 137, .55)");
		lanternGlow.addColorStop(1, "rgba(255, 224, 137, 0)");
		context.fillStyle = lanternGlow;
		context.beginPath();
		context.arc(lanternX, lanternY, gateWidth * .4, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = "#f4d477";
		context.beginPath();
		context.roundRect(lanternX - postWidth * .48, lanternY - postWidth * .72, postWidth * .96, postWidth * 1.45, postWidth * .18);
		context.fill();
	}
	context.restore();
}

function drawFinalSanctuary(x, y) {
	const width = worldSize.width * .11;
	const height = worldSize.height * .2;
	const baseY = y + height * .2;
	const roofY = y - height * .78;

	context.save();
	context.fillStyle = "rgba(76, 48, 47, .24)";
	context.beginPath();
	context.ellipse(x, baseY + height * .04, width * .62, height * .11, 0, 0, Math.PI * 2);
	context.fill();

	context.fillStyle = "#8c6954";
	context.beginPath();
	context.moveTo(x - width * .64, baseY - height * .6);
	context.lineTo(x, roofY);
	context.lineTo(x + width * .64, baseY - height * .6);
	context.lineTo(x + width * .48, baseY - height * .48);
	context.lineTo(x - width * .48, baseY - height * .48);
	context.closePath();
	context.fill();

	context.fillStyle = "#e5bd7d";
	context.beginPath();
	context.moveTo(x - width * .45, baseY - height * .56);
	context.lineTo(x, roofY + height * .12);
	context.lineTo(x + width * .45, baseY - height * .56);
	context.closePath();
	context.fill();

	context.fillStyle = "#8b5b4b";
	context.fillRect(x - width * .48, baseY - height * .52, width * .14, height * .72);
	context.fillRect(x + width * .34, baseY - height * .52, width * .14, height * .72);
	context.fillStyle = "#583f3b";
	context.beginPath();
	context.roundRect(x - width * .23, baseY - height * .4, width * .46, height * .6, width * .22);
	context.fill();

	const shrineGlow = context.createRadialGradient(x, baseY - height * .23, 1, x, baseY - height * .23, width * .55);
	shrineGlow.addColorStop(0, "rgba(255, 225, 148, .9)");
	shrineGlow.addColorStop(1, "rgba(255, 205, 111, 0)");
	context.fillStyle = shrineGlow;
	context.beginPath();
	context.arc(x, baseY - height * .23, width * .55, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = "#ffe49a";
	context.beginPath();
	context.arc(x, baseY - height * .23, width * .075, 0, Math.PI * 2);
	context.fill();

	context.fillStyle = "#b98354";
	for (let step = 0; step < 3; step += 1) {
		const stepWidth = width * (.62 - step * .1);
		context.fillRect(x - stepWidth / 2, baseY + step * height * .065, stepWidth, height * .055);
	}
	context.fillStyle = "#f4e3bf";
	context.font = `700 ${Math.max(10, width * .11)}px "DM Sans", sans-serif`;
	context.textAlign = "center";
	context.textBaseline = "middle";
	context.fillText("HOME", x, roofY + height * .02);
	context.restore();
}

function drawGardenTree(x, baseY, size, index) {
	const crownColor = ["#718765", "#80916b", "#647d5d", "#8a9870"][index % 4];
	const crownShade = ["#61775a", "#71835f", "#566f53", "#7a8967"][index % 4];
	const trunkWidth = Math.max(5, size * .12);

	context.save();
	context.globalAlpha = .16;
	context.fillStyle = "#425642";
	context.beginPath();
	context.ellipse(x, baseY + size * .04, size * .48, size * .1, 0, 0, Math.PI * 2);
	context.fill();
	context.globalAlpha = 1;

	context.fillStyle = "#796146";
	context.beginPath();
	context.moveTo(x - trunkWidth * .42, baseY);
	context.lineTo(x - trunkWidth * .18, baseY - size * .72);
	context.lineTo(x + trunkWidth * .15, baseY - size * .79);
	context.lineTo(x + trunkWidth * .48, baseY);
	context.closePath();
	context.fill();
	context.strokeStyle = "rgba(235, 207, 157, .28)";
	context.lineWidth = Math.max(1, size * .018);
	context.beginPath();
	context.moveTo(x - trunkWidth * .12, baseY - size * .12);
	context.lineTo(x + trunkWidth * .04, baseY - size * .67);
	context.stroke();

	const crown = [
		[-.36, -.72, .35], [-.12, -.94, .4], [.2, -.89, .42],
		[.4, -.7, .32], [.06, -.66, .39], [-.22, -.59, .31]
	];
	crown.forEach(([offsetX, offsetY, radius], clusterIndex) => {
		context.fillStyle = clusterIndex % 2 ? crownColor : crownShade;
		context.beginPath();
		context.arc(x + size * offsetX, baseY + size * offsetY, size * radius, 0, Math.PI * 2);
		context.fill();
	});

	context.globalAlpha = .19;
	context.fillStyle = "#dce1ad";
	context.beginPath();
	context.ellipse(x - size * .13, baseY - size * .94, size * .18, size * .07, -.5, 0, Math.PI * 2);
	context.ellipse(x + size * .18, baseY - size * .75, size * .13, size * .055, .4, 0, Math.PI * 2);
	context.fill();
	context.restore();
}

function drawPineTree(x, baseY, size, index) {
	const shades = ["#294f4b", "#315b53", "#3b6558", "#35544d"];
	const trunkWidth = Math.max(4, size * .1);
	context.save();
	context.globalAlpha = .2;
	context.fillStyle = "#182f32";
	context.beginPath();
	context.ellipse(x, baseY + size * .035, size * .32, size * .07, 0, 0, Math.PI * 2);
	context.fill();
	context.globalAlpha = 1;
	context.fillStyle = "#66553f";
	context.fillRect(x - trunkWidth / 2, baseY - size * .28, trunkWidth, size * .31);
	for (let layer = 0; layer < 4; layer += 1) {
		const top = baseY - size * (.98 - layer * .2);
		const halfWidth = size * (.21 + layer * .075);
		context.fillStyle = shades[(index + layer) % shades.length];
		context.beginPath();
		context.moveTo(x, top);
		context.lineTo(x - halfWidth, top + size * .42);
		context.quadraticCurveTo(x, top + size * .34, x + halfWidth, top + size * .42);
		context.closePath();
		context.fill();
		context.strokeStyle = "rgba(172, 190, 151, .17)";
		context.lineWidth = Math.max(1, size * .012);
		context.beginPath();
		context.moveTo(x, top + size * .08);
		context.lineTo(x - halfWidth * .58, top + size * .32);
		context.stroke();
	}
	context.restore();
}

function drawGardenPlants(width, height, random) {
	for (let index = 0; index < 22; index += 1) {
		const x = width * (.04 + random() * .92);
		const y = height * (.08 + random() * .84);
		if (isWaterPoint(x, y)) continue;
		const size = 8 + random() * 18;
		const green = random() > .5 ? "#728763" : "#89966d";
		context.save();
		context.globalAlpha = .46;
		context.fillStyle = green;
		for (let leaf = 0; leaf < 5; leaf += 1) {
			const angle = leaf * Math.PI * 2 / 5;
			context.beginPath();
			context.ellipse(
				x + Math.cos(angle) * size * .34,
				y + Math.sin(angle) * size * .2,
				size * .42,
				size * .19,
				angle,
				0,
				Math.PI * 2
			);
			context.fill();
		}
		context.restore();
	}
}

function drawGardenRocks(width, height, random) {
	for (let index = 0; index < 30; index += 1) {
		const x = width * (.025 + random() * .95);
		const y = height * (.1 + random() * .82);
		if (isWaterPoint(x, y)) continue;
		const size = 5 + random() * 15;
		context.save();
		context.globalAlpha = .54;
		context.fillStyle = index % 3 === 0 ? "#a99e83" : "#8e9884";
		context.beginPath();
		context.moveTo(x - size, y + size * .22);
		context.quadraticCurveTo(x - size * .82, y - size * .65, x - size * .18, y - size * .58);
		context.quadraticCurveTo(x + size * .64, y - size * .82, x + size, y + size * .18);
		context.quadraticCurveTo(x + size * .48, y + size * .64, x - size, y + size * .22);
		context.fill();
		context.globalAlpha = .35;
		context.strokeStyle = "#f0e9d2";
		context.lineWidth = 1.5;
		context.beginPath();
		context.moveTo(x - size * .38, y - size * .18);
		context.quadraticCurveTo(x, y - size * .62, x + size * .42, y - size * .2);
		context.stroke();
		context.restore();
	}
}

function drawGardenFlowers(width, height, random) {
	const flowerColors = ["#ead8a1", "#e7b6a7", "#eee9d5", "#c5a9c1"];
	for (let index = 0; index < 56; index += 1) {
		const x = width * (.025 + random() * .95);
		const y = height * (.08 + random() * .86);
		if (isWaterPoint(x, y)) continue;
		const size = 2.5 + random() * 3.2;
		const color = flowerColors[Math.floor(random() * flowerColors.length)];
		context.save();
		context.globalAlpha = .78;
		context.strokeStyle = "#748460";
		context.lineWidth = 1.4;
		context.beginPath();
		context.moveTo(x, y + size * 2);
		context.lineTo(x + (random() - .5) * size * 1.5, y);
		context.stroke();

		for (let petal = 0; petal < 5; petal += 1) {
			const angle = petal * Math.PI * 2 / 5;
			context.fillStyle = color;
			context.beginPath();
			context.ellipse(
				x + Math.cos(angle) * size * .72,
				y + Math.sin(angle) * size * .72,
				size * .58,
				size * .36,
				angle,
				0,
				Math.PI * 2
			);
			context.fill();
		}
		context.fillStyle = "#c99b5c";
		context.beginPath();
		context.arc(x, y, size * .28, 0, Math.PI * 2);
		context.fill();
		context.restore();
	}
}

function drawGrassTufts(width, height, random) {
	context.save();
	context.lineCap = "round";
	for (let index = 0; index < 180; index += 1) {
		const x = width * (.015 + random() * .97);
		const y = height * (.035 + random() * .92);
		if (isWaterPoint(x, y)) continue;
		const size = 4 + random() * 8;
		context.globalAlpha = .26 + random() * .2;
		context.strokeStyle = index % 2 ? "#526f4d" : "#8d986e";
		context.lineWidth = 1.4;
		context.beginPath();
		context.moveTo(x, y);
		context.quadraticCurveTo(x - size * .55, y - size, x - size * .7, y - size * 1.7);
		context.moveTo(x, y);
		context.quadraticCurveTo(x + size * .15, y - size * 1.15, x + size * .55, y - size * 1.8);
		context.moveTo(x, y);
		context.quadraticCurveTo(x + size * .6, y - size * .7, x + size, y - size * 1.35);
		context.stroke();
	}
	context.restore();
}

function drawForestMushrooms(width, height, random) {
	const patches = [
		[.13, .32], [.34, .68], [.61, .31], [.83, .78], [.92, .2], [.48, .9]
	];
	patches.forEach(([patchX, patchY], patchIndex) => {
		const x = width * patchX;
		const y = height * patchY;
		if (isWaterPoint(x, y)) return;
		const size = 8 + random() * 5;
		context.save();
		context.globalAlpha = .78;
		context.fillStyle = "#f0e2c6";
		context.beginPath();
		context.roundRect(x - size * .14, y - size * .15, size * .28, size * .75, size * .12);
		context.fill();
		context.fillStyle = patchIndex % 2 ? "#bd8063" : "#c89a64";
		context.beginPath();
		context.ellipse(x, y - size * .15, size * .72, size * .38, 0, Math.PI, Math.PI * 2);
		context.quadraticCurveTo(x + size * .62, y + size * .1, x, y + size * .04);
		context.quadraticCurveTo(x - size * .62, y + size * .1, x - size * .72, y - size * .15);
		context.fill();
		context.globalAlpha = .68;
		context.fillStyle = "#f3e5cb";
		context.beginPath();
		context.arc(x - size * .24, y - size * .3, size * .09, 0, Math.PI * 2);
		context.arc(x + size * .2, y - size * .27, size * .08, 0, Math.PI * 2);
		context.fill();
		context.restore();
	});
}

function drawBonsai() {
	if (!canvas.width || game.classList.contains("hidden")) return;

	const width = worldSize.width;
	const height = worldSize.height;
	const scale = garden.clientWidth / 500;
	const groundY = garden.clientHeight * .77;
	context.clearRect(0, 0, width, height);
	drawEnvironment();
	context.save();
	context.translate(width * .25 - 250 * scale, height * .58 - groundY);
	context.scale(scale, scale);
	context.fillStyle = "rgba(36, 44, 31, .2)";
	context.beginPath();
	context.ellipse(250, groundY / scale + 54, 72, 12, 0, 0, Math.PI * 2);
	context.fill();

	context.lineCap = "round";
	const bark = context.createLinearGradient(238, 0, 263, 0);
	bark.addColorStop(0, "#4e4934");
	bark.addColorStop(.48, "#806548");
	bark.addColorStop(1, "#574a36");
	context.strokeStyle = bark;
	context.shadowColor = "rgba(35, 44, 31, .25)";
	context.shadowBlur = 9;
	context.shadowOffsetY = 3;
	context.lineWidth = 13;
	context.beginPath();
	context.moveTo(250, groundY / scale);
	context.bezierCurveTo(243, 220, 276, 185, 251, 126);
	context.stroke();

	const branches = [
		[253, 206, 210, 192, 177, 154], [250, 190, 297, 177, 330, 143],
		[250, 160, 219, 136, 204, 108], [254, 145, 283, 121, 299, 94],
		[212, 190, 194, 179, 183, 166], [294, 177, 318, 159, 328, 150]
	];
	context.lineWidth = 6;
	for (const [x1, y1, x2, y2, x3, y3] of branches) {
		context.beginPath();
		context.moveTo(x1, y1);
		context.quadraticCurveTo(x2, y2, x3, y3);
		context.stroke();
	}

	const clusters = [
		[169, 148, 29], [194, 103, 27], [211, 132, 27], [301, 88, 31],
		[329, 138, 30], [343, 153, 23], [184, 163, 22], [287, 119, 26]
	];
	const canopy = currentLevel === 2
		? ["#536f59", "#668269", "#85916d"]
		: currentLevel === 3 ? ["#69734d", "#8b8757", "#a58b5b"] : ["#526b49", "#6f8253", "#899365"];
	context.shadowBlur = 11;
	for (const [index, [x, y, radius]] of clusters.entries()) {
		const highlight = canopy[index % canopy.length];
		const shade = canopy[(index + 1) % canopy.length];
		const foliage = context.createRadialGradient(
			x - radius * .3, y - radius * .35, radius * .08,
			x, y, radius * 1.15
		);
		foliage.addColorStop(0, highlight);
		foliage.addColorStop(1, shade);
		context.fillStyle = foliage;
		context.beginPath();
		context.ellipse(x, y, radius, radius * .72, -.2, 0, Math.PI * 2);
		context.fill();
		context.shadowBlur = 0;
		context.fillStyle = "rgba(236, 226, 174, .18)";
		context.beginPath();
		context.ellipse(x - radius * .24, y - radius * .23, radius * .33, radius * .13, -.28, 0, Math.PI * 2);
		context.fill();
		context.shadowBlur = 11;
	}

	context.shadowBlur = 0;
	const pot = context.createLinearGradient(205, 0, 295, 0);
	pot.addColorStop(0, "#995f49");
	pot.addColorStop(.45, "#c07d5c");
	pot.addColorStop(1, "#895541");
	context.fillStyle = pot;
	context.beginPath();
	context.moveTo(205, groundY / scale);
	context.lineTo(295, groundY / scale);
	context.lineTo(284, groundY / scale + 52);
	context.quadraticCurveTo(250, groundY / scale + 62, 216, groundY / scale + 52);
	context.closePath();
	context.fill();
	context.fillStyle = "#e4b58b";
	context.fillRect(201, groundY / scale, 98, 8);
	context.fillStyle = "rgba(244, 209, 157, .38)";
	context.fillRect(207, groundY / scale + 11, 3, 29);
	context.restore();

	leaves.forEach(({ x, y, color, size }) => {
		context.fillStyle = color;
		context.beginPath();
		context.ellipse(x, y, size, size * .62, -.35, 0, Math.PI * 2);
		context.fill();
	});
}

function growTree(event) {
	if (event.target.closest(".garden__pad, .garden__finish, .puzzle-switch, .puzzle-crate")) return;
	if (levelComplete) return;
	const bounds = garden.getBoundingClientRect();
	const x = event.clientX - bounds.left + cameraPosition.x;
	const y = event.clientY - bounds.top + cameraPosition.y;

	const colors = leafPalettes[currentPalette];
	leaves.push({
		x,
		y,
		color: colors[Math.floor(Math.random() * colors.length)],
		size: 7 + Math.random() * 6
	});
	growthCount.textContent = `${leaves.length} ${leaves.length === 1 ? "leaf" : "leaves"} grown`;
	gardenMessage.textContent = playerHealth <= 0
		? "Moss is out of hearts. Start over to restore health."
		: leaves.length >= 12 ? "Look at your little canopy." : "Every little leaf counts.";
	currentTerrain = "";
	gardenHint.classList.add("hidden");
	drawBonsai();
}

function resetGarden() {
	clearSavedProgress();
	currentLevel = 1;
	levelComplete = false;
	levelCompletePanel.classList.add("hidden");
	continueLevelButton.classList.add("hidden");
	playAgainButton.classList.add("hidden");
	updateLevelPresentation();
	leaves = [];
	collectionCounts = { coin: 0, leaf: 0, seed: 0 };
	playerScore = 0;
	playerHealth = maximumHealth;
	invulnerableUntil = 0;
	window.clearTimeout(damageTimer);
	player.classList.remove("is-damaged");
	collectibles = [];
	playerPosition = undefined;
	growthCount.textContent = "0 leaves grown";
	collectionAnnouncement.textContent = "";
	healthAnnouncement.textContent = "";
	checkpointAnnouncement.textContent = "";
	gardenMessage.textContent = "Follow the path to the garden gate.";
	currentTerrain = "";
	gardenHint.classList.remove("hidden");
	damageEffects.replaceChildren();
	renderCollectibles();
	renderEnemies();
	renderPuzzle();
	activeCheckpointId = "";
	renderCheckpoint();
	updateCollectionCounts();
	updateHealthDisplay();
	layoutPlayer();
	cameraPosition = playerPosition ? getCameraTarget() : null;
	renderCamera();
	drawBonsai();
	gardenMessage.textContent = getPuzzleHint();
	startEnemyMovement();
}

savedProgress = readSavedProgress();
updateContinueButton();

playButton.addEventListener("click", () => {
	resetGarden();
	showGame(true);
	saveCheckpoint("level-entry");
	gardenMessage.textContent = "Your garden is ready — a starting checkpoint has been saved.";
});
continueButton.addEventListener("click", () => {
	if (savedProgress) showGame(true, savedProgress);
});
homeButton.addEventListener("click", () => showGame(false));
resetButton.addEventListener("click", resetGarden);
continueLevelButton.addEventListener("click", () => {
	if (currentLevel < 3) enterLevel(currentLevel + 1);
});
playAgainButton.addEventListener("click", () => {
	resetGarden();
	garden.focus({ preventScroll: true });
});
garden.addEventListener("click", growTree);
garden.addEventListener("pointerdown", (event) => {
	if (!event.target.closest(".garden__direction")) garden.focus({ preventScroll: true });
});
window.addEventListener("keydown", handleMovementKeyDown);
window.addEventListener("keyup", handleMovementKeyUp);
window.addEventListener("blur", stopPlayerMovement);
document.addEventListener("click", (event) => {
	if (!event.target.closest("button")) return;
	initializeAudio();
	playSoundEffect("button");
}, true);
document.addEventListener("visibilitychange", () => {
	if (document.hidden) {
		stopPlayerMovement();
		stopEnemyMovement();
		window.clearInterval(musicTimer);
		musicTimer = 0;
		if (audioContext?.state === "running") {
			audioContext.suspend().catch((error) => console.error("Garden audio could not pause.", error));
		}
	} else if (!game.classList.contains("hidden")) {
		startEnemyMovement();
	}
	if (!document.hidden && audioContext?.state === "suspended") {
		audioContext.resume()
			.then(syncGardenMusic)
			.catch((error) => console.error("Garden audio could not resume.", error));
	} else if (!document.hidden) {
		syncGardenMusic();
	}
});
movementButtons.forEach((button) => {
	button.addEventListener("pointerdown", (event) => {
		if (playerHealth <= 0 || levelComplete) return;
		event.stopPropagation();
		event.preventDefault();
		heldPadDirections.add(button.dataset.move);
		padStartPositions.set(button, { ...playerPosition });
		button.setPointerCapture(event.pointerId);
		startPlayerMovement();
	});
	const releaseDirection = (event) => {
		heldPadDirections.delete(button.dataset.move);
		const startPosition = padStartPositions.get(button);
		padStartPositions.delete(button);
		if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
		if (startPosition && playerPosition.x === startPosition.x && playerPosition.y === startPosition.y) {
			movePlayerStep(button.dataset.move);
		}
	};
	button.addEventListener("pointerup", releaseDirection);
	button.addEventListener("pointercancel", releaseDirection);
	button.addEventListener("lostpointercapture", releaseDirection);
	button.addEventListener("click", (event) => {
		event.stopPropagation();
		if (event.detail === 0) movePlayerStep(button.dataset.move);
	});
});
settingsButton.addEventListener("click", () => settingsDialog.showModal());
controlsButton.addEventListener("click", () => controlsDialog.showModal());
document.querySelectorAll("[data-close-dialog]").forEach((button) => {
	button.addEventListener("click", () => button.closest("dialog").close());
});
document.querySelectorAll("dialog").forEach((dialog) => {
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) dialog.close();
	});
});
motionToggle.addEventListener("change", () => {
	document.body.classList.toggle("motion-paused", !motionToggle.checked);
});
musicToggle.addEventListener("change", () => {
	initializeAudio();
	syncGardenMusic();
});
soundToggle.addEventListener("change", initializeAudio);
paletteSelect.addEventListener("change", () => {
	currentPalette = paletteSelect.value;
});
window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
	new ResizeObserver(resizeCanvas).observe(garden);
}
