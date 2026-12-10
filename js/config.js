// ===================== إعدادات المنصة =====================
// إعدادات مشروع Firebase (mishkatmawhob). هذه الإعدادات علنية بطبيعتها، والحماية الفعلية في firestore.rules.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBDwLYzbdupbHS5-Q0XaJpb72Zj7GdDy3s',
  authDomain: 'mishkatmawhob.firebaseapp.com',
  projectId: 'mishkatmawhob',
  storageBucket: 'mishkatmawhob.firebasestorage.app',
  messagingSenderId: '857015958606',
  appId: '1:857015958606:web:949e024cff33decf11171f',
};

// بريد حساب Google للمنسق (يجب أن يطابق القائمة في firestore.rules)
export const COORDINATOR_EMAILS = ['waeljaksonstar@gmail.com', 'mmjacob888@gmail.com'];

export const SITE = {
  schoolName: 'مجمع مدارس مشكاة الشعلة الأهلية',
  platformName: 'كشّاف الموهوبين',
  logo: 'assets/logo.png', // ضع شعار المدرسة بهذا الاسم داخل مجلد assets
};

// كلمات مرور الوضع التجريبي فقط (في وضع Firebase يدخل المنسق والمعلمون بحساب Google)
export const DEMO_PASSWORDS = { coordinator: '1234', teacher: '1111' };

export const FB_VERSION = '12.19.0';
// مفتاح reCAPTCHA Enterprise العلني (لـ App Check)
export const RECAPTCHA_SITE_KEY = '6LdusUIuAAAAACWLudWae_J6Bgtl15oIAuxEn7D_';
// نماذج Gemini للمساعد الذكي بالترتيب (يُجرّب التالي إن تعذّر الأول)
export const AI_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];

export const APP_VERSION = '26';
