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
let walkTimer;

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

function showGame(isPlaying) {
	welcome.classList.toggle("hidden", isPlaying);
	game.classList.toggle("hidden", !isPlaying);
	game.setAttribute("aria-hidden", String(!isPlaying));
	if (isPlaying) {
		layoutPlayer();
		drawBonsai();
		garden.focus({ preventScroll: true });
	}
}

function layoutPlayer() {
	const bounds = garden.getBoundingClientRect();
	if (!bounds.width || !bounds.height) return;

	const playerWidth = player.getBoundingClientRect().width;
	if (!playerPosition) {
		playerPosition = {
			x: bounds.width * .08,
			y: bounds.height * .18
		};
	}
	playerPosition.x = Math.max(4, Math.min(playerPosition.x, bounds.width - playerWidth - 4));
	playerPosition.y = Math.max(bounds.height * .12, Math.min(playerPosition.y, bounds.height * .32));
	player.style.left = `${playerPosition.x}px`;
	player.style.bottom = `${playerPosition.y}px`;
}

function movePlayer(direction) {
	if (game.classList.contains("hidden")) return;
	layoutPlayer();

	const step = Math.max(12, Math.min(20, garden.clientWidth * .035));
	if (direction === "up") playerPosition.y += step;
	if (direction === "down") playerPosition.y -= step;
	if (direction === "left") {
		playerPosition.x -= step;
		player.classList.add("player--facing-left");
	}
	if (direction === "right") {
		playerPosition.x += step;
		player.classList.remove("player--facing-left");
	}
	layoutPlayer();

	player.classList.add("is-walking");
	window.clearTimeout(walkTimer);
	walkTimer = window.setTimeout(() => player.classList.remove("is-walking"), 320);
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
garden.addEventListener("keydown", (event) => {
	const direction = movementKeys[event.code];
	if (!direction || document.querySelector("dialog[open]")) return;
	event.preventDefault();
	movePlayer(direction);
});
movementButtons.forEach((button) => {
	button.addEventListener("click", (event) => {
		event.stopPropagation();
		movePlayer(button.dataset.move);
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
