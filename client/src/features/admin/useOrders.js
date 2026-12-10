import { useEffect, useState } from "react";
import { orderRepository } from "../orders/repository/orderRepository";

export const useOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    return orderRepository.subscribeAll(
      (items) => {
        setOrders(items);
        setLoading(false);
        setError("");
      },
      (cause) => {
        console.error(cause);
        setError("No fue posible leer los pedidos.");
        setLoading(false);
      },
    );
  }, []);

  return { orders, loading, error };
};
