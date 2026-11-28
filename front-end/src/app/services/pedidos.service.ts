import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CheckoutRequest, CheckoutResponse, DetallePedido, Pago, Pedido } from '../models/product';
import { API_URL } from './api.config';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  confirmar(datos: CheckoutRequest) { return this.http.post<CheckoutResponse>(`${this.api}/checkout`, datos); }
  mios() { return this.http.get<Pedido[]>(`${this.api}/pedidos/mios`); }
  todos() { return this.http.get<Pedido[]>(`${this.api}/pedidos`); }
  obtener(id: number) { return this.http.get<Pedido>(`${this.api}/pedidos/${id}`); }
  detalles(id: number) { return this.http.get<DetallePedido[]>(`${this.api}/pedidos/${id}/detalles`); }
  // Pago simulado del pedido (el cliente dueño o el administrador).
  pago(id: number) { return this.http.get<Pago>(`${this.api}/pagos/pedido/${id}`); }
  // Avanza el pedido al estado siguiente (empleado o administrador).
  cambiarEstado(id: number, estado: string) { return this.http.put<Pedido>(`${this.api}/pedidos/${id}/estado`, { estado }); }
}
