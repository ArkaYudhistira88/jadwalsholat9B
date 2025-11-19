document.addEventListener("DOMContentLoaded", function () {
  const lokasiElement = document.getElementById("lokasi");
  const tanggalElement = document.getElementById("tanggal-hari-ini");
  const waktuElement = document.getElementById("live-clock");
  const nextPrayerDisplay = document.querySelector(".next-prayer-time");
  const nextPrayerInfo = document.querySelector(".next-prayer-info");
  const prayerItems = document.querySelectorAll(".prayer-item");

  // =======================================================
  // FUNGSI UTAMA: PEMBARUAN WAKTU SHOLAT (Logika tetap sama)
  // =======================================================

  // Helper: Konversi waktu 'HH:MM' ke total menit dari tengah malam
  function timeToMinutes(timeStr) {
    const [hours, minutes] = timeStr.split(":").map(Number);
    return hours * 60 + minutes;
  }

  function updatePrayerTimes() {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const currentTimeMs = now.getTime();

    const prayerSchedule = Array.from(prayerItems).map((item) => {
      const name = item.querySelector(".prayer-name").textContent;
      const timeStr = item.querySelector(".prayer-time").textContent;
      const [hours, minutes] = timeStr.split(":").map(Number);
      const prayerDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        hours,
        minutes,
        0
      );

      return {
        name: name,
        timeStr: timeStr,
        minutes: timeToMinutes(timeStr),
        dateMs: prayerDate.getTime(),
      };
    });

    let nextPrayer = null;
    let timeDifferenceMs = Infinity;

    // Mencari waktu sholat yang akan datang hari ini
    for (const prayer of prayerSchedule) {
      let diff = prayer.dateMs - currentTimeMs;
      if (diff > 0 && diff < timeDifferenceMs) {
        timeDifferenceMs = diff;
        nextPrayer = prayer;
      }
    }

    // Jika tidak ada yang tersisa hari ini, sholat berikutnya adalah Subuh besok
    if (!nextPrayer) {
      const [subuhHours, subuhMinutes] = prayerSchedule[0].timeStr
        .split(":")
        .map(Number);
      const subuhTomorrowDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        subuhHours,
        subuhMinutes,
        0
      );
      timeDifferenceMs = subuhTomorrowDate.getTime() - currentTimeMs;
      nextPrayer = prayerSchedule[0]; // Subuh
    }

    // Tentukan Waktu Sholat Saat Ini (Sorotan)
    let currentPrayerIndex = -1;
    for (let i = prayerSchedule.length - 1; i >= 0; i--) {
      if (currentMinutes >= prayerSchedule[i].minutes) {
        currentPrayerIndex = i;
        break;
      }
    }
    if (
      currentPrayerIndex === -1 &&
      currentMinutes < prayerSchedule[0].minutes
    ) {
      currentPrayerIndex = prayerSchedule.length - 1;
    }

    // Terapkan/Hapus Class 'current-prayer'
    prayerItems.forEach((item, index) => {
      item.classList.remove("current-prayer");
      if (index === currentPrayerIndex) {
        item.classList.add("current-prayer");
      }
    });

    // Perbarui Tampilan Hitung Mundur
    if (nextPrayer) {
      const totalSeconds = Math.floor(timeDifferenceMs / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      const countdown = `${String(hours).padStart(2, "0")}:${String(
        minutes
      ).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      nextPrayerDisplay.textContent = `${nextPrayer.name} dalam ${countdown}`;
      nextPrayerInfo.textContent = "Waktu Sholat Berikutnya";
    } else {
      nextPrayerDisplay.textContent =
        "Waktu sholat berikutnya tidak ditemukan.";
      nextPrayerInfo.textContent = "Informasi Sholat";
    }
  }

  // =======================================================
  // FUNGSI: JAM DIGITAL & INTERVAL UTAMA
  // =======================================================
  function updateLiveClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    waktuElement.textContent = `${hours}:${minutes}:${seconds}`;

    updatePrayerTimes();
  }

  // =======================================================
  // FUNGSI: TANGGAL
  // =======================================================
  function setTanggalHariIni() {
    const today = new Date();
    const options = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    tanggalElement.textContent = today.toLocaleDateString("id-ID", options);
  }

  // =======================================================
  // FUNGSI BARU: CADANGAN LOKASI (BERDASARKAN IP)
  // =======================================================
  async function getIpLocation() {
    try {
      // Menggunakan ipapi.co untuk mendapatkan lokasi berdasarkan IP
      const response = await fetch("https://ipapi.co/json/");
      const data = await response.json();
      if (data.city && data.region) {
        return `${data.city}, ${data.region}`; // Contoh: "Bogor, West Java"
      }
      return "Lokasi berdasarkan IP";
    } catch (error) {
      return "Gagal mendapatkan lokasi IP";
    }
  }

  // =======================================================
  // FUNGSI: GEOLOCATION (Diperbaiki untuk Akurasi)
  // =======================================================
  function autoDetectLocation() {
    if (navigator.geolocation) {
      lokasiElement.textContent = "Mendeteksi lokasi...";

      // OPSI AKURASI TINGGI & TIMEOUT
      const options = {
        enableHighAccuracy: true, // Meminta GPS/akurasi terbaik
        timeout: 7000, // Batas waktu 7 detik
        maximumAge: 0, // Jangan gunakan cache lama
      };

      navigator.geolocation.getCurrentPosition(
        // SUKSES: Geolocation API
        (position) => {
          const { latitude, longitude } = position.coords;
          fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=id`
          )
            .then((response) => response.json())
            .then((data) => {
              // FIX: Menggunakan format Kota, Provinsi untuk akurasi kontekstual
              const city = data.city || data.locality;
              const subdivision = data.principalSubdivision;

              if (city && subdivision) {
                lokasiElement.textContent = `${city}, ${subdivision}`;
              } else if (city) {
                lokasiElement.textContent = city;
              } else {
                // Jika reverse geocode gagal, fallback ke data paling kasar (misal: negara/region)
                lokasiElement.textContent =
                  data.countryName || "Lokasi ditemukan";
              }
            })
            .catch(() => {
              lokasiElement.textContent = "Gagal memproses nama lokasi";
            });
        },

        // ERROR/GAGAL: Ditolak atau Timeout
        async (error) => {
          // Beri pesan sesuai jenis error
          if (error.code === error.PERMISSION_DENIED) {
            lokasiElement.textContent =
              "Izin lokasi ditolak. Menggunakan lokasi IP...";
          } else if (error.code === error.TIMEOUT) {
            lokasiElement.textContent =
              "Waktu deteksi lokasi habis. Menggunakan lokasi IP...";
          } else {
            lokasiElement.textContent =
              "Gagal mendeteksi lokasi. Menggunakan lokasi IP...";
          }

          // FALLBACK: Menggunakan lokasi berdasarkan IP
          lokasiElement.textContent = await getIpLocation();
        },
        options // Menerapkan opsi akurasi tinggi dan timeout
      );
    } else {
      // Geolocation tidak didukung sama sekali, langsung fallback ke IP
      lokasiElement.textContent =
        "Geolocation tidak didukung. Menggunakan lokasi IP...";
      getIpLocation().then(
        (location) => (lokasiElement.textContent = location)
      );
    }
  }

  // Panggilan awal dan pengaturan interval
  setTanggalHariIni();
  autoDetectLocation();
  updateLiveClock(); // Panggilan awal
  setInterval(updateLiveClock, 1000);
});

// Konfigurasi VANTA.NET dibiarkan seperti adanya
VANTA.NET({
  el: "#vanta-background",
  mouseControls: true,
  touchControls: true,
  gyroControls: false,
  minHeight: 200.0,
  minWidth: 200.0,
  scale: 1.0,
  scaleMobile: 1.0,
  color: 0x3f6190,
  backgroundColor: 0xf0f0f0,
  points: 10.0,
  maxDistance: 20.0,
  spacing: 15.0,
});
