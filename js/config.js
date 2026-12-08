// ===================== إعدادات المنصة =====================
// عند ربط Firebase: ضع إعدادات مشروعك هنا، وستنتقل المنصة تلقائيًا من الوضع التجريبي إلى قاعدة البيانات الحقيقية.
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const SITE = {
  schoolName: 'مجمع مدارس مشكاة الشعلة الأهلية',
  platformName: 'كشّاف الموهوبين',
  logo: 'assets/logo.png', // ضع شعار المدرسة بهذا الاسم داخل مجلد assets
};

// كلمات مرور الوضع التجريبي فقط (في وضع Firebase يكون الدخول بحسابات حقيقية)
export const DEMO_PASSWORDS = { coordinator: '1234', teacher: '1111' };
