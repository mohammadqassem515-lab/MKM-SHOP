import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import '../styles/Cart.css';

const Cart = () => {
  const [cartItems, setCartItems] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const savedCart = JSON.parse(localStorage.getItem('mkm_cart')) || [];
    setCartItems(savedCart);

    try {
      const savedUser = JSON.parse(localStorage.getItem('mkm_user'));
      if (savedUser) {
        setCurrentUser(savedUser);
        setCustomerName(savedUser.name || '');
        setCustomerEmail(savedUser.email || '');
      }
    } catch {
      setCurrentUser(null);
    }
  }, []);

  const updateCartStorage = (updatedItems) => {
    setCartItems(updatedItems);
    localStorage.setItem('mkm_cart', JSON.stringify(updatedItems));
  };

  const increaseQuantity = (id) => {
    const updated = cartItems.map(item =>
      item.id === id ? { ...item, quantity: item.quantity + 1 } : item
    );
    updateCartStorage(updated);
  };

  const decreaseQuantity = (id) => {
    const updated = cartItems.map(item =>
      item.id === id && item.quantity > 1
        ? { ...item, quantity: item.quantity - 1 }
        : item
    );
    updateCartStorage(updated);
  };

  const removeItem = (id) => {
    const updated = cartItems.filter(item => item.id !== id);
    updateCartStorage(updated);
  };

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const shipping = cartItems.length > 0 ? 10 : 0;
  const total = subtotal + (subtotal > 0 ? shipping : 0);

  const handleCheckout = async (e) => {
    e.preventDefault();

    if (cartItems.length === 0) {
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        user_id: currentUser ? currentUser.id : null,
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        customer_address: customerAddress.trim(),
        total_amount: total,
        items: cartItems.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
          price: item.price
        }))
      };

      const response = await fetch('http://localhost:5000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to place order');
      }

      alert(`Order placed successfully! Order ID: ${data.orderId}`);
      updateCartStorage([]);
      setCustomerAddress('');
      if (!currentUser) {
        setCustomerName('');
        setCustomerEmail('');
      }
    } catch (error) {
      alert(error.message || 'Could not complete checkout. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cartPage">
      <div className="cartHero">
        <h1>Shopping Cart</h1>
        <p>Review your selected items before proceeding to checkout</p>
      </div>

      {cartItems.length === 0 ? (
        <div className="emptyCart">
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything to your cart yet.</p>
          <Link to='/products' className='btn btn-primary'>  Start Shopping </Link>
        </div>
      ) : (
        <div className="cartContainer">
          <div className="cartItemsList">

            {cartItems.map(item => (
              <div className="cartItemCard" key={item.id}>
                <div className="cartItemImage">
                  <img src={item.image} alt={item.title} />
                </div>
                <div className="cartItemDetails">
                  <h3>{item.title}</h3>
                  <span className="cartItemPrice">${item.price}</span>
                </div>
                <div className="cartItemActions">
                  <div className="quantitySelector">
                    <button onClick={() => decreaseQuantity(item.id)}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => increaseQuantity(item.id)}>+</button>
                  </div>
                  <span className="itemTotalCost">${item.price * item.quantity}</span>
                  <button className="removeBtn" onClick={() => removeItem(item.id)}>
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="cartSummaryCard">
            <h2>Order Summary</h2>
            <div className="summaryRow">
              <span>Subtotal</span>
              <span>${subtotal}</span>
            </div>
            <div className="summaryRow">
              <span>Shipping</span>
              <span>${shipping}</span>
            </div>
            <div className="summaryDivider"></div>
            <div className="summaryRow totalRow">
              <span>Total</span>
              <span>${total}</span>
            </div>

            <form onSubmit={handleCheckout} className="checkoutForm">
              <div className="formGroup">
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
              </div>

              <div className="formGroup">
                <label>Email</label>
                <input
                  type="email"
                  placeholder="Enter email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  required
                />
              </div>

              <div className="formGroup">
                <label>Address</label>
                <input
                  type="text"
                  placeholder="Enter delivery address"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="checkoutBtn" disabled={submitting}>
                {submitting ? 'Placing Order...' : 'Proceed to Checkout'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;