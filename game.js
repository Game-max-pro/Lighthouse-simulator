const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Game States
let shipsSaved = 0;      
let shipsCollided = 0;   
let timeRemaining = 60;  
let lighthouseHealth = 100; 
let isGameOver = false;
let isPaused = false;       
let showHowToPlay = false;  
let gameInterval;

// Lighthouse Settings (Centered on a small island at the bottom center)
const lighthouse = { x: 400, y: 410, angle: -Math.PI / 2, beamLength: 500, beamWidth: 0.4 };



// Harbor Zone (Safe area at the top center)
// NEW: Harbor Zone relocated to the Left Wall, centered vertically
const harbor = { x: 0, y: 150, width: 25, height: 150 };

// Adjust Icebergs to create a defensive barrier path leading to the left wall
const icebergs = [
    { x: 250, y: 120, radius: 25 },
    { x: 550, y: 200, radius: 30 },
    { x: 320, y: 280, radius: 22 },
    { x: 600, y: 320, radius: 28 }
];

// Active Ships Array
let ships = [];
let spawnTimer = 0;

// Mouse/Touch Tracking
let pointerX = 400;
let pointerY = 100;
let isPointerDown = false;

// Helper to calculate the alignment status string
function getAlignmentStatus() {
    if (shipsSaved > shipsCollided) return "ANGEL";
    if (shipsSaved < shipsCollided) return "DEVIL";
    return "HUMAN";
}

// Spawn a new ship from left or right edges moving blindly
// NEW: Ships spawn strictly from the right side and move left
function spawnShip() {
    ships.push({
        x: canvas.width + 20,              // Starts completely off-screen on the right edge
        y: Math.random() * 250 + 100,      // Chooses a random height in the middle water lane
        vx: -(Math.random() * 0.4 + 0.2),  // Slower baseline speed moving left
        vy: Math.random() * 0.2 - 0.1,     // Slight vertical drift so they aren't perfectly straight
        radius: 12,
        isIlluminated: false,
        hasCrashed: false,
        hasSaved: false
    });
}

function startClock() {
    gameInterval = setInterval(function() {
        if (!isPaused && !isGameOver && timeRemaining > 0 && lighthouseHealth > 0) {
            timeRemaining--;
        } else if (lighthouseHealth <= 0 || timeRemaining <= 0) {
            isGameOver = true;
            clearInterval(gameInterval);
        }
    }, 1000);
}

// Track Aim Input
function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    pointerX = (event.clientX - rect.left) * scaleX;
    pointerY = (event.clientY - rect.top) * scaleY;
    
    if (!isPaused && !isGameOver) {
        lighthouse.angle = Math.atan2(pointerY - lighthouse.y, pointerX - lighthouse.x);
    }
}

canvas.addEventListener("pointerdown", function(event) {
    isPointerDown = true;
    updatePointer(event);
    
    // --- CLICK HANDLING ON INTERACTIVE ZONES ---
    
    // 1. If Game is Over, handle Game Over Screen Restart Button click
    if (isGameOver) {
        if (pointerX > 320 && pointerX < 480 && pointerY > 310 && pointerY < 360) {
            resetGame();
        }
        return;
    }

    // 2. Clicked TOP LEFT Corner: Pause/Resume Toggle Button (x: 20 to 60, y: 15 to 55)
    if (pointerX > 20 && pointerX < 60 && pointerY > 15 && pointerY < 55) {
        if (showHowToPlay) {
            showHowToPlay = false; 
        } else {
            isPaused = !isPaused;  
        }
        return;
    }

    // 3. Clicked inside the Pause Menu dialog boxes
    if (isPaused) {
        if (showHowToPlay) {
            // Clicked "BACK" inside How To Play screen
            if (pointerX > 340 && pointerX < 460 && pointerY > 310 && pointerY < 350) {
                showHowToPlay = false;
            }
        } else {
            // Clicked "RESUME" inside Pause Menu
            if (pointerX > 320 && pointerX < 480 && pointerY > 160 && pointerY < 200) {
                isPaused = false;
            }
            // Clicked "HOW TO PLAY" inside Pause Menu
            if (pointerX > 320 && pointerX < 480 && pointerY > 215 && pointerY < 255) {
                showHowToPlay = true;
            }
            // Clicked "RESTART" inside Pause Menu
            if (pointerX > 320 && pointerX < 480 && pointerY > 270 && pointerY < 310) {
                resetGame();
            }
        }
    }
});

canvas.addEventListener("pointermove", function(event) {
    if (!isPointerDown) return;
    updatePointer(event);
});

canvas.addEventListener("pointerup", function() { isPointerDown = false; });
canvas.addEventListener("pointerleave", function() { isPointerDown = false; });

function resetGame() {
    shipsSaved = 0;
    shipsCollided = 0;
    timeRemaining = 60;
    lighthouseHealth = 100;
    isGameOver = false;
    isPaused = false;
    showHowToPlay = false;
    ships = [];
    spawnTimer = 0;
    clearInterval(gameInterval);
    startClock();
}

function updateGame() {
    if (isGameOver || isPaused) return;

    spawnTimer++;
    if (spawnTimer % 140 === 0) spawnShip(); 

    ships.forEach((ship, index) => {
        let angleToShip = Math.atan2(ship.y - lighthouse.y, ship.x - lighthouse.x);
        let diffAngle = angleToShip - lighthouse.angle;
        
        while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
        while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;

        if (Math.abs(diffAngle) < lighthouse.beamWidth / 2) {
            ship.isIlluminated = true;
            let dx = pointerX - ship.x;
            let dy = pointerY - ship.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 5) {
                ship.vx += (dx / dist) * 0.04;
                ship.vy += (dy / dist) * 0.04;
            }
        } else {
            ship.isIlluminated = false;
        }

        let speed = Math.sqrt(ship.vx*ship.vx + ship.vy*ship.vy);
        if (speed > 2) {
            ship.vx = (ship.vx / speed) * 2;
            ship.vy = (ship.vy / speed) * 2;
        }

        ship.x += ship.vx;
        ship.y += ship.vy;

        // Collision Check: Icebergs
        icebergs.forEach(berg => {
            let idx = ship.x - berg.x;
            let idy = ship.y - berg.y;
            let idist = Math.sqrt(idx*idx + idy*idy);
            if (idist < ship.radius + berg.radius && !ship.hasCrashed) {
                ship.hasCrashed = true;
                shipsCollided++;
                lighthouseHealth = Math.max(0, lighthouseHealth - 20); 
                setTimeout(() => ships.splice(ships.indexOf(ship), 1), 300);
            }
        });

        // Victory Check: Safe Harbor Reach
        if (ship.x > harbor.x && ship.x < harbor.x + harbor.width && ship.y < harbor.y + harbor.height && !ship.hasSaved) {
            ship.hasSaved = true;
            shipsSaved++;
            setTimeout(() => ships.splice(ships.indexOf(ship), 1), 300);
        }

        if (ship.x < -50 || ship.x > canvas.width + 50 || ship.y > canvas.height + 50) {
            ships.splice(index, 1);
        }
    });

    if (lighthouseHealth <= 0) isGameOver = true;
}

function draw() {
    updateGame();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Left Harbor Zone Green Box
    ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
    ctx.fillRect(harbor.x, harbor.y, harbor.width, harbor.height);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 3;
    ctx.strokeRect(harbor.x, harbor.y, harbor.width, harbor.height);

    // 2. Draw Icebergs
    icebergs.forEach(berg => {
        ctx.beginPath();
        ctx.arc(berg.x, berg.y, berg.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    });

    // 3. Draw Lighthouse Beam
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lighthouse.x, lighthouse.y);
    ctx.arc(lighthouse.x, lighthouse.y, lighthouse.beamLength, lighthouse.angle - lighthouse.beamWidth/2, lighthouse.angle + lighthouse.beamWidth/2);
    ctx.lineTo(lighthouse.x, lighthouse.y);
    ctx.fillStyle = "rgba(254, 240, 138, 0.15)";
    ctx.fill();
    ctx.restore();


    // Draw Lighthouse Beam Graphic Overlay
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lighthouse.x, lighthouse.y);
    ctx.arc(lighthouse.x, lighthouse.y, lighthouse.beamLength, lighthouse.angle - lighthouse.beamWidth/2, lighthouse.angle + lighthouse.beamWidth/2);
    ctx.lineTo(lighthouse.x, lighthouse.y);
    ctx.fillStyle = "rgba(254, 240, 138, 0.15)";
    ctx.fill();
    ctx.restore();

    // Draw Active Cargo Ships
    ships.forEach(ship => {
        ctx.beginPath();
        ctx.arc(ship.x, ship.y, ship.radius, 0, Math.PI * 2);
        if (ship.hasCrashed) ctx.fillStyle = "#ef4444";
        else if (ship.hasSaved) ctx.fillStyle = "#10b981";
        else ctx.fillStyle = ship.isIlluminated ? "#eab308" : "#475569";
        ctx.fill();
        ctx.closePath();
    });

    // Draw Island Base & Lighthouse Tower
    ctx.beginPath();
    ctx.arc(lighthouse.x, lighthouse.y + 40, 60, Math.PI, 0);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.closePath();
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(lighthouse.x - 10, lighthouse.y - 30, 20, 50);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(lighthouse.x - 12, lighthouse.y - 40, 24, 10);

    // --- HUD TEXT OVERLAYS ---
    ctx.fillStyle = "#f8fafc";
    ctx.font = "14px 'Courier New'";
    // Shifted Saved and Crashed metrics down slightly to clear the top-left button space
    ctx.fillText(`SAVED: ${shipsSaved}`, 80, 32);
    ctx.fillText(`CRASHED: ${shipsCollided}`, 80, 52);
    ctx.fillText(`DAWN IN: ${timeRemaining}s`, 620, 35);
    
    let currentAlignment = getAlignmentStatus();
    ctx.fillText(`SOUL STATUS: ${currentAlignment}`, 620, 55);

    // Alignment meter drawing
    ctx.fillText(`ALIGNMENT:`, 20, 425);
    ctx.fillStyle = "#334155";
    ctx.fillRect(110, 412, 140, 15);
    let balance = 70;
    if (shipsSaved + shipsCollided > 0) {
        balance = (shipsSaved / (shipsSaved + shipsCollided)) * 140;
    }
    ctx.fillStyle = currentAlignment === "ANGEL" ? "#34d399" : currentAlignment === "DEVIL" ? "#f87171" : "#fbbf24";
    ctx.fillRect(110 + balance - 4, 410, 8, 19);

    // Hull integrity drawing
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(`HULL:`, 590, 425);
    ctx.fillStyle = "#334155";
    ctx.fillRect(640, 412, 140, 15);
    ctx.fillStyle = lighthouseHealth > 20 ? "#38bdf8" : "#ef4444";
    ctx.fillRect(640, 412, (lighthouseHealth / 100) * 140, 15);

    // --- NEW: TOP LEFT PAUSE BUTTON GRAPHIC ---
    if (!isGameOver) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(20, 15, 40, 40);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(20, 15, 40, 40);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";
    
    if (isPaused) {
        ctx.fillText("▶", 40, 41); 
    } else {
        ctx.fillText("⏸", 40, 40); 
    }
    ctx.textAlign = "left";
}

// --- SCREEN MENUS OVERLAYS (PAUSE / HOW TO PLAY / GAME OVER) ---
if (isGameOver) {
    ctx.fillStyle = "rgba(5, 11, 20, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    let finalSoul = getAlignmentStatus();
    
    ctx.font = "bold 28px 'Courier New'";
    if (lighthouseHealth <= 0) {
        ctx.fillStyle = "#ef4444";
        ctx.fillText("THE LIGHTHOUSE WAS DESTROYED", canvas.width / 2, 110);
    } else {
        ctx.fillStyle = "#34d399";
        ctx.fillText("THE NIGHT HAS ENDED", canvas.width / 2, 110);
    }

    ctx.fillStyle = "#f8fafc";
    ctx.font = "22px 'Courier New'";
    ctx.fillText("YOUR FINAL SOUL RATING:", canvas.width / 2, 170);
    
    if (finalSoul === "ANGEL") ctx.fillStyle = "#34d399";
    else if (finalSoul === "DEVIL") ctx.fillStyle = "#ef4444";
    else ctx.fillStyle = "#fbbf24";
    
    ctx.font = "bold 45px 'Courier New'";
    ctx.fillText(`[ ${finalSoul} ]`, canvas.width / 2, 225);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px 'Courier New'";
    ctx.fillText(`Total Escorted: ${shipsSaved}  |  Total Wrecked: ${shipsCollided}`, canvas.width / 2, 270);

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(320, 310, 160, 50);
    ctx.strokeStyle = "#475569";
    ctx.strokeRect(320, 310, 160, 50);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "18px 'Courier New'";
    ctx.fillText("NEXT SHIFT", canvas.width / 2, 342);
    ctx.textAlign = "left";

} else if (isPaused) {
    ctx.fillStyle = "rgba(5, 11, 20, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";

    if (showHowToPlay) {
        // --- DRAW TUTORIAL (HOW TO PLAY CARD) ---
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(150, 60, 500, 320);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(150, 60, 500, 320);

        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 22px 'Courier New'";
        ctx.fillText("WARDEN TELEMETRY MANUAL", canvas.width / 2, 100);

        ctx.fillStyle = "#e2e8f0";
        ctx.font = "14px 'Courier New'";
        ctx.fillText("1. Drag / hold your screen to aim the light beam.", canvas.width / 2, 150);
        ctx.fillText("2. Blind ships travel straight into heavy icebergs.", canvas.width / 2, 180);
        ctx.fillText("3. SHINE your beam on ships to pull them to safety.", canvas.width / 2, 210);
        ctx.fillText("4. Escort ships into the top green harbor zone.", canvas.width / 2, 240);
        ctx.fillText("5. Saves increase ANGEL karma. Crashes drag you to DEVIL.", canvas.width / 2, 270);

        ctx.fillStyle = "#334155";
        ctx.fillRect(340, 310, 120, 40);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(340, 310, 120, 40);
        ctx.fillStyle = "#f8fafc";
        ctx.fillText("BACK", canvas.width / 2, 335);

    } else {
        // --- DRAW THREE-BUTTON PAUSE MENU MODAL ---
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 32px 'Courier New'";
        ctx.fillText("SHIFT PAUSED", canvas.width / 2, 110);

        // Button 1: Resume Simulation
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(320, 160, 160, 40);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(320, 160, 160, 40);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "16px 'Courier New'";
        ctx.fillText("RESUME", canvas.width / 2, 185);

        // Button 2: Open Manual
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(320, 215, 160, 40);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(320, 215, 160, 40);
        ctx.fillStyle = "#f8fafc";
        ctx.fillText("HOW TO PLAY", canvas.width / 2, 240);

        // NEW: Button 3: Restart Current Session
        ctx.fillStyle = "#991b1b"; 
        ctx.fillRect(320, 270, 160, 40);
        ctx.strokeStyle = "#f87171";
        ctx.strokeRect(320, 270, 160, 40);
        ctx.fillStyle = "#f8fafc";
        ctx.fillText("RESTART", canvas.width / 2, 295);
    }
    ctx.textAlign = "left";
}

requestAnimationFrame(draw);
}

// Run Ignition Setup
startClock();
spawnShip();
draw();
