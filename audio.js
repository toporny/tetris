const AudioManager = {
    ctx: null,
    enabled: false,

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
            this.enabled = true;
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    playTone(frequency, type, duration, vol = 0.1) {
        if (!this.enabled || !this.ctx) return;

        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);

            gainNode.gain.setValueAtTime(vol, this.ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);

            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            console.error("Audio error", e);
        }
    },

    playMove() {
        this.playTone(300, 'sine', 0.1, 0.05);
    },

    playRotate() {
        this.playTone(450, 'square', 0.1, 0.05);
    },

    playDrop() {
        if (!this.enabled || !this.ctx) return;
        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.1);

            gainNode.gain.setValueAtTime(0.1, this.ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);

            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);

            osc.start();
            osc.stop(this.ctx.currentTime + 0.1);
        } catch (e) { }
    },

    playClear(linesCount = 1) {
        if (!this.enabled || !this.ctx) return;
        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();

            osc.type = 'sine'; // Głęboki bas

            // Im więcej linii, tym ton ZACZYNA SIĘ i KOŃCZY na ciut wyższej częstotliwości by nie mulić
            let startFreq = 100 + (linesCount * 15);
            let endFreq = 10 + (linesCount * 10);

            osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + 0.6);

            // Trochę łagodniejszy przyrost głośności 
            let baseVol = 0.5 + (linesCount * 0.2); // dawniej 0.3

            gainNode.gain.setValueAtTime(baseVol, this.ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.6);

            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);

            osc.start();
            osc.stop(this.ctx.currentTime + 0.6);

            // Dla 3 lub 4 linii dodajemy 'chropowaty' wstrząs
            if (linesCount >= 3) {
                const rumble = this.ctx.createOscillator();
                const rumbleGain = this.ctx.createGain();
                rumble.type = 'sawtooth';

                // Rumble też idzie lekko wyżej by się zarysować zamiast buczeć
                freqRumbleStart = 60 + (linesCount * 15);
                freqRumbleEnd = 20 + (linesCount * 10);

                rumble.frequency.setValueAtTime(freqRumbleStart, this.ctx.currentTime);
                rumble.frequency.linearRampToValueAtTime(freqRumbleEnd, this.ctx.currentTime + 0.5);

                rumbleGain.gain.setValueAtTime(baseVol * 0.5, this.ctx.currentTime);
                rumbleGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

                rumble.connect(rumbleGain);
                rumbleGain.connect(this.ctx.destination);
                rumble.start();
                rumble.stop(this.ctx.currentTime + 0.5);
            }
        } catch (e) { }
    },

    bgmOdd: null,
    bgmEven: null,
    bgmStart: null,
    currentBgm: null,
    crossfadeInterval: null,

    initAudioTracks() {
        if (!this.bgmStart) {
            this.bgmStart = new Audio('mp3/roman_sol-retro-disco-club-455009.mp3');
            this.bgmStart.loop = true;
            this.bgmOdd = new Audio('mp3/desifreemusic-neon-horizon-retro-synthwave-background-music-for-night-drive-492892.mp3');
            this.bgmOdd.loop = true;
            this.bgmEven = new Audio('mp3/mondamusic-synthwave-retro-pop-80s-491693.mp3');
            this.bgmEven.loop = true;
        }
    },

    playGameOver() {
        if (!this.enabled || !this.ctx) return;
        this.playStartScreenMusic(); // Muzyka ze start screen wraca na game overze
        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, this.ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(50, this.ctx.currentTime + 1);

            gainNode.gain.setValueAtTime(0.2, this.ctx.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 1);

            osc.connect(gainNode);
            gainNode.connect(this.ctx.destination);

            osc.start();
            osc.stop(this.ctx.currentTime + 1);
        } catch (e) { }
    },

    stopAllBgm() {
        clearInterval(this.crossfadeInterval);
        if (this.bgmStart) {
            this.bgmStart.pause(); this.bgmStart.volume = 0;
            this.bgmOdd.pause(); this.bgmOdd.volume = 0;
            this.bgmEven.pause(); this.bgmEven.volume = 0;
        }
    },

    playStartScreenMusic() {
        this.initAudioTracks();
        if (this.currentBgm === this.bgmStart) return;

        this.crossfade(this.currentBgm, this.bgmStart);
        this.currentBgm = this.bgmStart;
    },

    playLevelMusic(level) {
        this.initAudioTracks();

        const nextBgm = (level % 2 === 0) ? this.bgmEven : this.bgmOdd;

        if (this.currentBgm === nextBgm) return;

        this.crossfade(this.currentBgm, nextBgm);
        this.currentBgm = nextBgm;
    },

    crossfade(oldAudio, newAudio) {
        clearInterval(this.crossfadeInterval);

        // Rozpoczenie nowego odsłuchu z głośnością 0
        newAudio.volume = 0;
        newAudio.play().catch(e => console.log('Autoplay prevent:', e));

        let fadePoint = 0;
        this.crossfadeInterval = setInterval(() => {
            fadePoint += 0.05;
            if (fadePoint >= 1) {
                fadePoint = 1;
                clearInterval(this.crossfadeInterval);
                if (oldAudio) {
                    oldAudio.pause();
                }
            }
            if (oldAudio) {
                oldAudio.volume = Math.max(0, 0.5 * (1 - fadePoint));
            }
            newAudio.volume = Math.min(0.5, 0.5 * fadePoint); // max volume = 0.5
        }, 120); // Skutkuje przejściem w ok ~2-3 sekundy
    }
};
