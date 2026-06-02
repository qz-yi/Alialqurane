export interface City {
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
  country: string;
}

export const CITIES: City[] = [
  // ── Iraqi governorates & major cities ──────────────────────────────────
  { nameAr: "بغداد", nameEn: "Baghdad", lat: 33.3152, lon: 44.3661, country: "العراق" },
  { nameAr: "الحلة / بابل", nameEn: "Hilla / Babil", lat: 32.4757, lon: 44.4217, country: "العراق" },
  { nameAr: "النجف الأشرف", nameEn: "Najaf", lat: 32.0042, lon: 44.3351, country: "العراق" },
  { nameAr: "كربلاء المقدسة", nameEn: "Karbala", lat: 32.6169, lon: 44.0244, country: "العراق" },
  { nameAr: "البصرة", nameEn: "Basra", lat: 30.5085, lon: 47.7804, country: "العراق" },
  { nameAr: "الكوفة", nameEn: "Kufa", lat: 32.0388, lon: 44.4016, country: "العراق" },
  { nameAr: "الموصل", nameEn: "Mosul", lat: 36.3566, lon: 43.159, country: "العراق" },
  { nameAr: "أربيل", nameEn: "Erbil", lat: 36.1911, lon: 44.009, country: "العراق" },
  { nameAr: "السليمانية", nameEn: "Sulaymaniyah", lat: 35.5616, lon: 45.435, country: "العراق" },
  { nameAr: "كركوك", nameEn: "Kirkuk", lat: 35.4681, lon: 44.3924, country: "العراق" },
  { nameAr: "تكريت", nameEn: "Tikrit", lat: 34.6084, lon: 43.6928, country: "العراق" },
  { nameAr: "الرمادي", nameEn: "Ramadi", lat: 33.4249, lon: 43.299, country: "العراق" },
  { nameAr: "الفلوجة", nameEn: "Fallujah", lat: 33.3497, lon: 43.7858, country: "العراق" },
  { nameAr: "بعقوبة / ديالى", nameEn: "Baqubah", lat: 33.745, lon: 44.6477, country: "العراق" },
  { nameAr: "الكوت / واسط", nameEn: "Kut", lat: 32.4872, lon: 45.8246, country: "العراق" },
  { nameAr: "الديوانية", nameEn: "Diwaniyah", lat: 31.9935, lon: 44.9294, country: "العراق" },
  { nameAr: "الناصرية / ذي قار", nameEn: "Nasiriyah", lat: 31.058, lon: 46.253, country: "العراق" },
  { nameAr: "العمارة / ميسان", nameEn: "Amarah", lat: 31.8433, lon: 47.1516, country: "العراق" },
  { nameAr: "السماوة / المثنى", nameEn: "Samawah", lat: 31.3189, lon: 45.2847, country: "العراق" },
  { nameAr: "سامراء", nameEn: "Samarra", lat: 34.2004, lon: 43.8731, country: "العراق" },
  { nameAr: "عنة / الأنبار", nameEn: "Ana", lat: 34.4639, lon: 41.9994, country: "العراق" },
  { nameAr: "دهوك", nameEn: "Dohuk", lat: 36.8669, lon: 42.9865, country: "العراق" },
  // ── Gulf & Arab world ───────────────────────────────────────────────────
  { nameAr: "مكة المكرمة", nameEn: "Makkah", lat: 21.3891, lon: 39.8579, country: "السعودية" },
  { nameAr: "المدينة المنورة", nameEn: "Madinah", lat: 24.5247, lon: 39.5692, country: "السعودية" },
  { nameAr: "الرياض", nameEn: "Riyadh", lat: 24.6877, lon: 46.7219, country: "السعودية" },
  { nameAr: "جدة", nameEn: "Jeddah", lat: 21.4858, lon: 39.1925, country: "السعودية" },
  { nameAr: "الكويت", nameEn: "Kuwait City", lat: 29.3759, lon: 47.9774, country: "الكويت" },
  { nameAr: "دبي", nameEn: "Dubai", lat: 25.2048, lon: 55.2708, country: "الإمارات" },
  { nameAr: "أبو ظبي", nameEn: "Abu Dhabi", lat: 24.4539, lon: 54.3773, country: "الإمارات" },
  { nameAr: "الدوحة", nameEn: "Doha", lat: 25.2854, lon: 51.531, country: "قطر" },
  { nameAr: "مسقط", nameEn: "Muscat", lat: 23.5858, lon: 58.4059, country: "عمان" },
  { nameAr: "عمّان", nameEn: "Amman", lat: 31.9566, lon: 35.9456, country: "الأردن" },
  { nameAr: "دمشق", nameEn: "Damascus", lat: 33.5138, lon: 36.2765, country: "سوريا" },
  { nameAr: "بيروت", nameEn: "Beirut", lat: 33.8938, lon: 35.5018, country: "لبنان" },
  { nameAr: "القاهرة", nameEn: "Cairo", lat: 30.0444, lon: 31.2357, country: "مصر" },
  { nameAr: "طرابلس", nameEn: "Tripoli", lat: 32.9024, lon: 13.1807, country: "ليبيا" },
  { nameAr: "تونس", nameEn: "Tunis", lat: 36.8065, lon: 10.1815, country: "تونس" },
  { nameAr: "الجزائر", nameEn: "Algiers", lat: 36.7372, lon: 3.0869, country: "الجزائر" },
  { nameAr: "الرباط", nameEn: "Rabat", lat: 34.0209, lon: -6.8416, country: "المغرب" },
  // ── Non-Arab Muslim countries ────────────────────────────────────────────
  { nameAr: "طهران", nameEn: "Tehran", lat: 35.6892, lon: 51.389, country: "إيران" },
  { nameAr: "إسطنبول", nameEn: "Istanbul", lat: 41.0082, lon: 28.9784, country: "تركيا" },
  { nameAr: "إسلام آباد", nameEn: "Islamabad", lat: 33.6844, lon: 73.0479, country: "باكستان" },
  { nameAr: "كراتشي", nameEn: "Karachi", lat: 24.8608, lon: 67.0104, country: "باكستان" },
  { nameAr: "كابل", nameEn: "Kabul", lat: 34.5553, lon: 69.2075, country: "أفغانستان" },
  { nameAr: "كوالالمبور", nameEn: "Kuala Lumpur", lat: 3.139, lon: 101.6869, country: "ماليزيا" },
  { nameAr: "جاكرتا", nameEn: "Jakarta", lat: -6.2088, lon: 106.8456, country: "إندونيسيا" },
  // ── Western diaspora ─────────────────────────────────────────────────────
  { nameAr: "لندن", nameEn: "London", lat: 51.5074, lon: -0.1278, country: "المملكة المتحدة" },
  { nameAr: "برلين", nameEn: "Berlin", lat: 52.52, lon: 13.405, country: "ألمانيا" },
  { nameAr: "باريس", nameEn: "Paris", lat: 48.8566, lon: 2.3522, country: "فرنسا" },
  { nameAr: "نيويورك", nameEn: "New York", lat: 40.7128, lon: -74.006, country: "الولايات المتحدة" },
  { nameAr: "تورنتو", nameEn: "Toronto", lat: 43.6532, lon: -79.3832, country: "كندا" },
  { nameAr: "ملبورن", nameEn: "Melbourne", lat: -37.8136, lon: 144.9631, country: "أستراليا" },
];

export const DEFAULT_CITY_INDEX = 1; // Hilla / Babil
