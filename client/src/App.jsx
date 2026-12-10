import { BrowserRouter, Route, Routes } from "react-router-dom"
import { SiteLayout } from "./components/SiteLayout"
import { AdminLayout } from "./components/AdminLayout"
import { CatalogPage } from "./features/catalog/CatalogPage"
import { ProductDetailPage } from "./features/catalog/ProductDetailPage"
import { CartPage } from "./features/cart/CartPage"
import { LoginPage } from "./features/admin/LoginPage"
import { SummaryPage } from "./features/admin/SummaryPage"
import { OrdersPage } from "./features/admin/OrdersPage"
import { OrderDetailPage } from "./features/admin/OrderDetailPage"
import { ProductsAdminPage } from "./features/products/ui/ProductsAdminPage"
import { ProductFormPage } from "./features/products/ui/ProductFormPage"
import { NotFoundPage } from "./pages/NotFoundPage"

export const App = () => {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<SiteLayout />}>
                    <Route index element={ <CatalogPage /> } />
                    <Route path="/producto/:id" element={ <ProductDetailPage /> } />
                    <Route path="/carrito" element={ <CartPage /> } />
                    <Route path="/admin/ingresar" element={ <LoginPage /> } />

                    <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={ <SummaryPage /> } />
                        <Route path="pedidos" element={ <OrdersPage /> } />
                        <Route path="pedidos/:id" element={ <OrderDetailPage /> } />
                        <Route path="productos" element={ <ProductsAdminPage /> } />
                        <Route path="productos/nuevo" element={ <ProductFormPage /> } />
                        <Route path="productos/:id" element={ <ProductFormPage /> } />
                    </Route>

                    <Route path="*" element={ <NotFoundPage /> } />
                </Route>
            </Routes>
        </BrowserRouter>
    )
}
