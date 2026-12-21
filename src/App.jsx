import { useState, lazy, Suspense } from "react";
import { Routes, Route, Outlet } from "react-router-dom";
import { ThemeProvider } from "react-bootstrap";
import { Provider } from "react-redux";
import { Toaster } from "react-hot-toast";

import store from "./store/auth.js";
import { UserAuthContextProvider } from "./firebase/auth/UserAuthContext";
import { LoaderProvider, useLoader } from "./constants/LoaderContext";
import LoaderR from "./components/common/LoaderR";
import Layout from "./components/layout";
import Header from "./components/common/Header";

// Pages — lazy-loaded for route-level code splitting
const Home                  = lazy(() => import("./pages/Home"));
const ForgotPasswordPage    = lazy(() => import("./pages/ForgotPasswordPage"));
const Dashboard             = lazy(() => import("./pages/dashboard/Dashboard"));
const UserManagement        = lazy(() => import("./pages/dashboard/UserManagement"));
const Setting               = lazy(() => import("./pages/dashboard/Setting"));
const DietitianManagement   = lazy(() => import("./pages/dashboard/DietitianManagement"));
const DietitianRequests     = lazy(() => import("./pages/dashboard/DietitianRequests"));
const DietChartRequests     = lazy(() => import("./pages/dashboard/DietChartRequests"));
const DietPlanPage          = lazy(() => import("./pages/dashboard/DietPlan"));
const AIDietPlans           = lazy(() => import("./pages/dashboard/AIDietPlans"));
const AIDietPlanReview      = lazy(() => import("./pages/dashboard/AIDietPlanReview"));
const AIDietPlanView        = lazy(() => import("./pages/dashboard/AIDietPlanView"));
const NutritionConfigPage   = lazy(() => import("./pages/dashboard/NutritionConfig"));
const CouponManagement      = lazy(() => import("./pages/dashboard/CouponManagement"));
const CouponRedemptions     = lazy(() => import("./pages/dashboard/CouponRedemptions"));
const Appointments          = lazy(() => import("./pages/dashboard/Appointments"));
const CourseManagement      = lazy(() => import("./pages/dashboard/CourseManagement"));
const CourseForm            = lazy(() => import("./pages/dashboard/CourseForm"));
const HealthGoalsList       = lazy(() => import("./pages/dashboard/ai-diet-plan/HealthGoalsList"));
const DiseaseList           = lazy(() => import("./pages/dashboard/ai-diet-plan/DiseaseList"));
const FoodAllergiesList     = lazy(() => import("./pages/dashboard/ai-diet-plan/FoodAllergiesList"));
const CuisineList           = lazy(() => import("./pages/dashboard/ai-diet-plan/CuisineList"));
const MedicalConditionsList = lazy(() => import("./pages/dashboard/ai-diet-plan/MedicalConditionsList"));
const BroadcastEmailPage    = lazy(() => import("./pages/dashboard/BroadcastEmail"));
const Earnings              = lazy(() => import("./pages/dashboard/Earnings"));
const Career                = lazy(() => import("./pages/dashboard/Career"));
const OfflineAppointments   = lazy(() => import("./pages/dashboard/OfflineAppointments"));
const OfflineDietCharts     = lazy(() => import("./pages/dashboard/OfflineDietCharts"));
const GymOwnerManagement    = lazy(() => import("./pages/dashboard/GymOwnerManagement"));
const FranchiseEnquiriesPage = lazy(() => import("./pages/dashboard/FranchiseEnquiries"));
const DietitianPlanView     = lazy(() => import("./pages/dashboard/DietitianPlanView"));

const LoaderHandler = () => {
  const { loading } = useLoader();
  return loading ? <LoaderR /> : null;
};

// Equivalent of the Next.js `isDashboard` branch in _app.js: dashboard routes
// get the Header + Layout shell, everything else renders bare.
function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleSidebar = () => setSidebarOpen((prev) => !prev);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <>
      <Header onToggle={toggleSidebar} sidebarOpen={sidebarOpen} />
      <Layout sidebarOpen={sidebarOpen} onClose={closeSidebar}>
        <Outlet />
      </Layout>
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <Provider store={store}>
        <UserAuthContextProvider>
          <LoaderProvider>
            <LoaderHandler />
            <Toaster />

            <Suspense fallback={<LoaderR />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="user-management" element={<UserManagement />} />
                <Route path="dietitian-requests" element={<DietitianRequests />} />
                <Route path="diet-chart-requests" element={<DietChartRequests />} />
                <Route path="dietitian-management" element={<DietitianManagement />} />
                <Route path="gym-owner-management" element={<GymOwnerManagement />} />
                <Route path="setting" element={<Setting />} />
                <Route path="diet-plan/:id" element={<DietPlanPage />} />
                <Route path="ai-diet-plans" element={<AIDietPlans />} />
                <Route path="ai-diet-plans/:id" element={<AIDietPlanReview />} />
                <Route path="ai-diet-plans/:id/view" element={<AIDietPlanView />} />
                <Route path="nutrition-config" element={<NutritionConfigPage />} />
                <Route path="coupon-management" element={<CouponManagement />} />
                <Route path="coupon-redemptions" element={<CouponRedemptions />} />
                <Route path="appointments" element={<Appointments />} />
                <Route path="offline-appointments" element={<OfflineAppointments />} />
                <Route path="offline-diet-charts" element={<OfflineDietCharts />} />
                <Route path="dietitian-plans/:id/view" element={<DietitianPlanView />} />
                <Route path="course-management" element={<CourseManagement />} />
                <Route path="course-management/new" element={<CourseForm />} />
                <Route path="course-management/:id/edit" element={<CourseForm />} />
                <Route path="ai-diet-plan/health-goals" element={<HealthGoalsList />} />
                <Route path="ai-diet-plan/diseases" element={<DiseaseList />} />
                <Route path="ai-diet-plan/food-allergies" element={<FoodAllergiesList />} />
                <Route path="ai-diet-plan/cuisines" element={<CuisineList />} />
                <Route path="ai-diet-plan/medical-conditions" element={<MedicalConditionsList />} />
                <Route path="broadcast-email" element={<BroadcastEmailPage />} />
                <Route path="earnings" element={<Earnings />} />
                <Route path="career" element={<Career />} />
                <Route path="franchise-enquiries" element={<FranchiseEnquiriesPage />} />
              </Route>
            </Routes>
            </Suspense>

            <div id="recaptcha-container" className="d-none" />
          </LoaderProvider>
        </UserAuthContextProvider>
      </Provider>
    </ThemeProvider>
  );
}

export default App;
