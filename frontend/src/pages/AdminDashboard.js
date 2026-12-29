import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/AdminDashboard.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";
const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

const INITIAL_PRODUCT_FORM = {
  title: "",
  price: "",
  category: "General",
  image: "/assets/default.jpg",
  description: "",
};

function getStoredUser() {
  try {
    const raw = localStorage.getItem("mkm_user") || localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const currentUser = useMemo(() => getStoredUser(), []);

  const [activeTab, setActiveTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [messages, setMessages] = useState([]);

  const [productForm, setProductForm] = useState(INITIAL_PRODUCT_FORM);
  const [editingId, setEditingId] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const adminHeaders = useMemo(
    () => ({
      "Content-Type": "application/json",
      "x-user-id": currentUser?.id ? String(currentUser.id) : "",
    }),
    [currentUser?.id]
  );

  const loadProducts = useCallback(async () => {
    const res = await fetch(`${API_BASE}/api/products`);
    const data = await res.json().catch(() => []);
    if (res.ok && Array.isArray(data)) setProducts(data);
  }, []);

  const loadOrders = useCallback(async () => {
    const res = await fetch(`${API_BASE}/api/orders`, { headers: adminHeaders });
    const data = await res.json().catch(() => []);
    if (res.ok && Array.isArray(data)) setOrders(data);
  }, [adminHeaders]);

  const loadMessages = useCallback(async () => {
    const res = await fetch(`${API_BASE}/api/contact`, { headers: adminHeaders });
    const data = await res.json().catch(() => []);
    if (res.ok && Array.isArray(data)) setMessages(data);
  }, [adminHeaders]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([loadProducts(), loadOrders(), loadMessages()]);
    } catch {
      setError("Failed to connect to backend server.");
    } finally {
      setLoading(false);
    }
  }, [loadProducts, loadOrders, loadMessages]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== "admin") return;
    loadAll();
  }, [currentUser, loadAll]);

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setFeedback("");
    setError("");

    const payload = {
      title: productForm.title.trim(),
      price: Number(productForm.price),
      category: productForm.category.trim() || "General",
      image: productForm.image.trim() || "/assets/default.jpg",
      description: productForm.description.trim(),
    };

    try {
      const url = editingId
        ? `${API_BASE}/api/products/${editingId}`
        : `${API_BASE}/api/products`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: adminHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Failed to save product.");
        return;
      }

      setFeedback(editingId ? "Product updated." : "Product created.");
      setProductForm(INITIAL_PRODUCT_FORM);
      setEditingId(null);
      await loadProducts();
    } catch {
      setError("Network error while saving product.");
    }
  };

  const handleEditProduct = (product) => {
    setActiveTab("products");
    setEditingId(product.id);
    setProductForm({
      title: product.title || "",
      price: product.price ?? "",
      category: product.category || "General",
      image: product.image || "/assets/default.jpg",
      description: product.description || "",
    });
  };

  const handleDeleteProduct = async (id) => {
    setFeedback("");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/products/${id}`, {
        method: "DELETE",
        headers: adminHeaders,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to delete product.");
        return;
      }
      setFeedback("Product deleted.");
      await loadProducts();
    } catch {
      setError("Network error while deleting product.");
    }
  };

  const handleOrderStatusChange = async (orderId, status) => {
    setFeedback("");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: adminHeaders,
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to update order status.");
        return;
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, status } : null));
      }
      setFeedback(`Order #${orderId} updated to "${status}".`);
    } catch {
      setError("Network error while updating status.");
    }
  };

  const handleViewItems = async (order) => {
    setSelectedOrder(order);
    setOrderItems([]);
    setLoadingItems(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`${API_BASE}/api/orders/${order.id}/items`, {
        headers: { "x-user-id": String(currentUser.id) },
      });
      const data = await res.json().catch(() => []);
      if (res.ok && Array.isArray(data)) {
        setOrderItems(data);
        setTimeout(() => {
            document.querySelector(".order-details-card")?.scrollIntoView({behavior: "smooth"});
        },60);
      } else {
        setError(data.error || "Failed to load order items.");
      }
    } catch {
      setError("Network error while loading order items.");
    } finally {
      setLoadingItems(false);
    }
  };

  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div className="admin-page">
        <div className="admin-card">
          <h2>Admin Access Required</h2>
          <p>Please sign in with an administrator account to access this dashboard.</p>
          <button type="button" className="btn-primary" onClick={() => navigate("/auth")}>
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1>MKM-SHOP Admin Dashboard</h1>
          <p className="admin-subtitle">Logged in as {currentUser.email}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={loadAll} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
      </header>

      <nav className="admin-tabs">
        <button
          type="button"
          className={activeTab === "products" ? "tab active" : "tab"}
          onClick={() => setActiveTab("products")}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          className={activeTab === "orders" ? "tab active" : "tab"}
          onClick={() => setActiveTab("orders")}
        >
          Orders ({orders.length})
        </button>
        <button
          type="button"
          className={activeTab === "messages" ? "tab active" : "tab"}
          onClick={() => setActiveTab("messages")}
        >
          Messages ({messages.length})
        </button>
      </nav>

      {feedback && <div className="admin-alert success">{feedback}</div>}
      {error && <div className="admin-alert error">{error}</div>}

      {activeTab === "products" && (
        <section className="admin-section">
          <form className="admin-card admin-form" onSubmit={handleProductSubmit}>
            <h3>{editingId ? `Edit Product #${editingId}` : "Add New Product"}</h3>
            <div className="form-grid">
              <input
                type="text"
                placeholder="Title"
                value={productForm.title}
                onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                required
              />
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Price"
                value={productForm.price}
                onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Category"
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
              />
              <input
                type="text"
                placeholder="Image URL (/assets/...)"
                value={productForm.image}
                onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
              />
            </div>
            <textarea
              rows="2"
              placeholder="Description"
              value={productForm.description}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
            />
            <div className="form-actions">
              <button type="submit" className="btn-primary">
                {editingId ? "Update Product" : "Create Product"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setProductForm(INITIAL_PRODUCT_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="admin-card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>{p.title}</td>
                    <td>{p.category}</td>
                    <td>${Number(p.price).toFixed(2)}</td>
                    <td className="actions-cell">
                      <button type="button" className="btn-edit" onClick={() => handleEditProduct(p)}>
                        Edit
                      </button>
                      <button type="button" className="btn-delete" onClick={() => handleDeleteProduct(p.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === "orders" && (
        <section className="admin-section">
          <div className="admin-card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{o.customer_name}</td>
                    <td>{o.customer_email}</td>
                    <td>{o.customer_address}</td>
                    <td>${Number(o.total_amount).toFixed(2)}</td>
                    <td>
                      <select
                        className="status-select"
                        value={o.status || "pending"}
                        onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button type="button" className="btn-edit" onClick={() => handleViewItems(o)}>
                        View Items
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedOrder && (
            <div className="admin-card order-details-card">
              <div className="details-header">
                <h3>
                  Order #{selectedOrder.id} Items ({selectedOrder.status || "pending"})
                </h3>
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => {
                    setSelectedOrder(null);
                    setOrderItems([]);
                  }}
                >
                  Close
                </button>
              </div>

              {loadingItems ? (
                <p>Loading items...</p>
              ) : orderItems.length === 0 ? (
                <p>No items found for this order.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderItems.map((item) => (
                        <tr key={item.id}>
                          <td>{item.title || `Product #${item.product_id}`}</td>
                          <td>{item.quantity}</td>
                          <td>${Number(item.price).toFixed(2)}</td>
                          <td>${(Number(item.price) * Number(item.quantity)).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === "messages" && (
        <section className="admin-section">
          <div className="admin-card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td>#{m.id}</td>
                    <td>{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}