import { useCallback, useEffect, useState } from "react";
import { orderRepository } from "../repository/orderRepository";

export const useOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const unsubscribe = orderRepository.subscribeAll(
      (items) => {
        if (!active) return;
        setOrders(items);
        setLoading(false);
        setError("");
      },
      (cause) => {
        if (!active) return;
        console.error(cause);
        setError("No fue posible leer los pedidos.");
        setLoading(false);
      },
    );
    return () => { active = false; unsubscribe(); };
  }, [attempt]);

  const retry = useCallback(() => {
    setLoading(true);
    setError("");
    setAttempt((value) => value + 1);
  }, []);

  return { orders, loading, error, retry };
};
