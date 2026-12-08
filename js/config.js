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
export const COORDINATOR_EMAILS = ['waeljaksonstar@gmail.com'];

export const SITE = {
  schoolName: 'مجمع مدارس مشكاة الشعلة الأهلية',
  platformName: 'كشّاف الموهوبين',
  logo: 'assets/logo.png', // ضع شعار المدرسة بهذا الاسم داخل مجلد assets
};

// كلمات مرور الوضع التجريبي فقط (في وضع Firebase يدخل المنسق والمعلمون بحساب Google)
export const DEMO_PASSWORDS = { coordinator: '1234', teacher: '1111' };
