// ==========================================
// 1. Imports & Pages
// ==========================================
import React from "react";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./Components/Navbar";
import Footer from "./Components/Footer";
import Home from "./pages/Home";
import Products from "./pages/Products";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Cart from "./Components/Cart";
import Auth from "./pages/Auth";
import AdminDashboard from "./pages/AdminDashboard";
import "./App.css";

// ==========================================
// 2. Inner Layout (Applies Offset Only Off Home)
// ==========================================
const AppLayout = () => {
  const location = useLocation();
  const isHome = location.pathname === "/";

  // Read current user from localStorage to guard the admin route
  const getSavedUser = () => {
    try {
      return JSON.parse(localStorage.getItem("mkm_user")) || null;
    } catch {
      return null;
    }
  };

  const currentUser = getSavedUser();

  return (
    <div className="app">
      {/* Fixed navigation bar */}
      <Navbar />

      {/* Offset only non-home routes so Home hero stays flush */}
      <main className={`mainContent ${isHome ? "" : "page-offset"}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/cart" element={<Cart />} />
          <Route
            path="/admin"
            element={
              currentUser?.role === "admin" ? (
                <AdminDashboard currentUser={currentUser} />
              ) : (
                <Auth />
              )
            }
          />
        </Routes>
      </main>

      {/* Global footer */}
      <Footer />
    </div>
  );
};

// ==========================================
// 3. Root App Component
// ==========================================
const App = () => {
  return (
    <HashRouter>
      <AppLayout />
    </HashRouter>
  );
};

export default App;