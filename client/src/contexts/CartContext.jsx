import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext();
const STORAGE_KEY = "nunas_cart";

const loadCart = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
};

export const CartProvider = ({ children }) => {

    const [items, setItems] = useState(loadCart);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch {
            return;
        }
    }, [items]);

    const add = (product, quantity = 1) => {
        setItems((current) => {
            const found = current.find((item) => item.id === product.id);
            if (found) {
                return current.map((item) => item.id === product.id
                    ? { ...item, quantity: Math.min(item.quantity + quantity, 50) }
                    : item);
            }
            return [...current, { id: product.id, name: product.name, price: product.price, imageUrl: product.imageUrl, quantity }];
        });
    };

    const setQuantity = (id, quantity) => {
        const value = Math.max(1, Math.min(Number(quantity) || 1, 50));
        setItems((current) => current.map((item) => item.id === id ? { ...item, quantity: value } : item));
    };

    const remove = (id) => setItems((current) => current.filter((item) => item.id !== id));

    const replace = (next) => setItems(next);

    const clear = () => setItems([]);

    const count = items.reduce((sum, item) => sum + item.quantity, 0);

    return (
        <CartContext.Provider value={{ items, count, add, setQuantity, remove, replace, clear }}>
            {children}
        </CartContext.Provider>
    );
};

export const useCart = () => {
    return useContext(CartContext);
};
