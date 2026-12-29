// ==========================================
// 1. Imports & Styles
// ==========================================
import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "../styles/Navbar.css";

// ==========================================
// 2. Navbar Component (localStorage Sync)
// ==========================================
const Navbar = () => {
  const [cartCount, setCartCount] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Sync cart item count and logged-in user from localStorage
  useEffect(() => {
    const syncState = () => {
      const savedCart = JSON.parse(localStorage.getItem("mkm_cart")) || [];
      const totalItems = savedCart.reduce((sum, item) => sum + (item.quantity || 1), 0);
      setCartCount(totalItems);

      try {
        const savedUser = JSON.parse(localStorage.getItem("mkm_user"));
        setCurrentUser(savedUser || null);
      } catch {
        setCurrentUser(null);
      }
    };

    syncState();
    const interval = setInterval(syncState, 1000);
    return () => clearInterval(interval);
  }, []);

  // Close mobile drawer automatically when route changes
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // ==========================================
  // 3. Logout Handler
  // ==========================================
  const handleLogout = () => {
    localStorage.removeItem("mkm_user");
    setCurrentUser(null);
    setMenuOpen(false);
    navigate("/login");
  };

  // ==========================================
  // 4. Render Responsive Fixed Navbar
  // ==========================================
  return (
    <header className="navbar">
      <div className="navbar-inner">
        {/* Brand anchor on the left */}
        <div className="nav-brand">
          <Link to="/" onClick={() => setMenuOpen(false)}>
            MKM-SHOP
          </Link>
        </div>

        {/* Hamburger toggle button for mobile/tablet */}
        <button
          type="button"
          className="nav-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        {/* Navigation links (collapsible drawer on small screens) */}
        <nav className={`nav-links ${menuOpen ? "open" : ""}`}>
          <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/products" onClick={() => setMenuOpen(false)}>Products</Link>
          <Link to="/about" onClick={() => setMenuOpen(false)}>About</Link>
          <Link to="/contact" onClick={() => setMenuOpen(false)}>Contact</Link>

          {/* Visible only when the stored user has the admin role */}
          {currentUser?.role === "admin" && (
            <Link to="/admin" className="nav-admin" onClick={() => setMenuOpen(false)}>
              Admin
            </Link>
          )}

          {currentUser ? (
            <>
              <span className="nav-user">Hi, {currentUser.name}</span>
              <button type="button" className="nav-logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <Link to="/login" onClick={() => setMenuOpen(false)}>Login</Link>
          )}

          <Link to="/cart" className="nav-cart" onClick={() => setMenuOpen(false)}>
            Cart ({cartCount})
          </Link>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;