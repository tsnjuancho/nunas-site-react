import { BrowserRouter, Route, Routes } from "react-router-dom"
import { AppLayout } from "./components/AppLayout"
import { AdminLayout } from "./components/AdminLayout"
import { HomePage } from "./pages/HomePage"
import { ProductDetailPage } from "./features/products/ui/ProductDetailPage"
import { CartPage } from "./features/cart/CartPage"
import { LoginPage } from "./features/auth/LoginPage"
import { InvitePage } from "./features/auth/InvitePage"
import { TeamPage } from "./features/team/ui/TeamPage"
import { DashboardPage } from "./pages/DashboardPage"
import { OrdersPage } from "./features/orders/ui/OrdersPage"
import { OrderDetailPage } from "./features/orders/ui/OrderDetailPage"
import { ProductPage } from "./features/products/ui/ProductPage"
import { ProductFormPage } from "./features/products/ui/ProductFormPage"
import { NotFoundPage } from "./pages/NotFoundPage"

export const App = () => {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<AppLayout />}>
                    <Route index element={ <HomePage /> } />
                    <Route path="/producto/:id" element={ <ProductDetailPage /> } />
                    <Route path="/carrito" element={ <CartPage /> } />
                    <Route path="/admin/ingresar" element={ <LoginPage /> } />
                    <Route path="/admin/invitacion" element={ <InvitePage /> } />

                    <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={ <DashboardPage /> } />
                        <Route path="pedidos" element={ <OrdersPage /> } />
                        <Route path="equipo" element={ <TeamPage /> } />
                        <Route path="pedidos/:id" element={ <OrderDetailPage /> } />
                        <Route path="productos" element={ <ProductPage /> } />
                        <Route path="productos/nuevo" element={ <ProductFormPage /> } />
                        <Route path="productos/:id" element={ <ProductFormPage /> } />
                    </Route>

                    <Route path="*" element={ <NotFoundPage /> } />
                </Route>
            </Routes>
        </BrowserRouter>
    )
}
