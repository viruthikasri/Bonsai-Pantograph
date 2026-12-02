const welcome = document.querySelector("#welcome");
const game = document.querySelector("#game");
const playButton = document.querySelector("#play-button");
const homeButton = document.querySelector("#home-button");
const resetButton = document.querySelector("#reset-button");
const garden = document.querySelector("#garden");
const canvas = document.querySelector("#bonsai-canvas");
const context = canvas.getContext("2d");
const growthCount = document.querySelector("#growth-count");
const gardenMessage = document.querySelector("#garden-message");
const gardenHint = document.querySelector("#garden-hint");
const settingsButton = document.querySelector("#settings-button");
const controlsButton = document.querySelector("#controls-button");
const settingsDialog = document.querySelector("#settings-dialog");
const controlsDialog = document.querySelector("#controls-dialog");
const motionToggle = document.querySelector("#motion-toggle");
const paletteSelect = document.querySelector("#palette-select");
const player = document.querySelector("#player");
const movementButtons = document.querySelectorAll("[data-move]");

const leafPalettes = {
	garden: ["#738b59", "#84966a", "#9ba577", "#bd9b68"],
	autumn: ["#bb7545", "#d39750", "#d8b46b", "#9d704b"],
	blossom: ["#c77d87", "#d99ca0", "#b981a3", "#d6b77c"]
};

let leaves = [];
let currentPalette = paletteSelect.value;
let playerPosition;
let movementFrame = 0;
let lastMovementFrame = 0;
let walkTimer;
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

function showGame(isPlaying) {
	welcome.classList.toggle("hidden", isPlaying);
	game.classList.toggle("hidden", !isPlaying);
	game.setAttribute("aria-hidden", String(!isPlaying));
	if (isPlaying) {
		layoutPlayer();
		drawBonsai();
		garden.focus({ preventScroll: true });
	} else {
		stopPlayerMovement();
	}
}

function layoutPlayer() {
	const width = garden.clientWidth;
	const height = garden.clientHeight;
	if (!width || !height) return;

	const playerBounds = player.getBoundingClientRect();
	if (!playerPosition) {
		playerPosition = {
			x: width * .08,
			y: height * .18
		};
	}
	playerPosition.x = Math.max(4, Math.min(playerPosition.x, width - playerBounds.width - 4));
	playerPosition.y = Math.max(4, Math.min(playerPosition.y, height - playerBounds.height - 4));
	player.style.transform = `translate3d(${playerPosition.x}px, ${-playerPosition.y}px, 0)`;
}

function activeMovementDirections() {
	const directions = new Set(heldPadDirections);
	heldKeys.forEach((code) => {
		if (movementKeys[code]) directions.add(movementKeys[code]);
	});
	return directions;
}

function movePlayerStep(direction, distance = 20) {
	layoutPlayer();
	const [horizontal, vertical] = movementVectors[direction];
	const magnitude = Math.hypot(horizontal, vertical);
	playerPosition.x += horizontal * distance / magnitude;
	playerPosition.y += vertical * distance / magnitude;
	if (horizontal < 0) player.classList.add("player--facing-left");
	if (horizontal > 0) player.classList.remove("player--facing-left");
	layoutPlayer();

	player.classList.add("is-walking");
	window.clearTimeout(walkTimer);
	walkTimer = window.setTimeout(() => {
		if (!activeMovementDirections().size) player.classList.remove("is-walking");
	}, 180);
}

function updatePlayerMovement(timestamp) {
	movementFrame = 0;
	if (game.classList.contains("hidden")) {
		stopPlayerMovement();
		return;
	}

	const directions = activeMovementDirections();
	if (!directions.size) {
		lastMovementFrame = 0;
		player.classList.remove("is-walking");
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
		movementFrame = window.requestAnimationFrame(updatePlayerMovement);
		return;
	}

	if (horizontal < 0) player.classList.add("player--facing-left");
	if (horizontal > 0) player.classList.remove("player--facing-left");
	player.classList.add("is-walking");

	if (lastMovementFrame) {
		const elapsed = Math.min((timestamp - lastMovementFrame) / 1000, .05);
		const distance = movementSpeed * elapsed / magnitude;
		playerPosition.x += horizontal * distance;
		playerPosition.y += vertical * distance;
		layoutPlayer();
	}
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
	lastMovementFrame = 0;
	player.classList.remove("is-walking");
}

function handleMovementKeyDown(event) {
	const direction = movementKeys[event.code];
	if (!direction || game.classList.contains("hidden") || document.querySelector("dialog[open]")) return;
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
	const pixelRatio = window.devicePixelRatio || 1;
	canvas.width = Math.round(bounds.width * pixelRatio);
	canvas.height = Math.round(bounds.height * pixelRatio);
	context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
	layoutPlayer();
	drawBonsai();
}

function drawBonsai() {
	if (!canvas.width || game.classList.contains("hidden")) return;

	const bounds = garden.getBoundingClientRect();
	const width = bounds.width;
	const height = bounds.height;
	const scale = width / 500;
	const groundY = height * .77;
	context.clearRect(0, 0, width, height);
	context.save();
	context.scale(scale, scale);

	context.lineCap = "round";
	context.strokeStyle = "#66533d";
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
	context.fillStyle = "#62764f";
	for (const [x, y, radius] of clusters) {
		context.beginPath();
		context.ellipse(x, y, radius, radius * .72, -.2, 0, Math.PI * 2);
		context.fill();
	}

	leaves.forEach(({ x, y, color, size }) => {
		context.fillStyle = color;
		context.beginPath();
		context.ellipse(x / scale, y / scale, size / scale, size * .62 / scale, -.35, 0, Math.PI * 2);
		context.fill();
	});

	context.fillStyle = "#b87355";
	context.beginPath();
	context.moveTo(205, groundY / scale);
	context.lineTo(295, groundY / scale);
	context.lineTo(284, groundY / scale + 52);
	context.quadraticCurveTo(250, groundY / scale + 62, 216, groundY / scale + 52);
	context.closePath();
	context.fill();
	context.fillStyle = "#e4b58b";
	context.fillRect(201, groundY / scale, 98, 8);
	context.restore();
}

function growTree(event) {
	const bounds = garden.getBoundingClientRect();
	const x = event.clientX - bounds.left;
	const y = event.clientY - bounds.top;
	if (y > bounds.height * .76 || y < bounds.height * .08) return;

	const colors = leafPalettes[currentPalette];
	leaves.push({
		x,
		y,
		color: colors[Math.floor(Math.random() * colors.length)],
		size: 7 + Math.random() * 6
	});
	growthCount.textContent = `${leaves.length} ${leaves.length === 1 ? "leaf" : "leaves"} grown`;
	gardenMessage.textContent = leaves.length >= 12 ? "Look at your little canopy." : "Every little leaf counts.";
	gardenHint.classList.add("hidden");
	drawBonsai();
}

function resetGarden() {
	leaves = [];
	growthCount.textContent = "0 leaves grown";
	gardenMessage.textContent = "Every little leaf counts.";
	gardenHint.classList.remove("hidden");
	drawBonsai();
}

playButton.addEventListener("click", () => showGame(true));
homeButton.addEventListener("click", () => showGame(false));
resetButton.addEventListener("click", resetGarden);
garden.addEventListener("click", growTree);
garden.addEventListener("pointerdown", (event) => {
	if (!event.target.closest(".garden__direction")) garden.focus({ preventScroll: true });
});
window.addEventListener("keydown", handleMovementKeyDown);
window.addEventListener("keyup", handleMovementKeyUp);
window.addEventListener("blur", stopPlayerMovement);
document.addEventListener("visibilitychange", () => {
	if (document.hidden) stopPlayerMovement();
});
movementButtons.forEach((button) => {
	button.addEventListener("pointerdown", (event) => {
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
paletteSelect.addEventListener("change", () => {
	currentPalette = paletteSelect.value;
});
window.addEventListener("resize", resizeCanvas);

if ("ResizeObserver" in window) {
	new ResizeObserver(resizeCanvas).observe(garden);
}
