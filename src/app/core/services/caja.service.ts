import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CajaService {
  private apiUrl = `${environment.apiUrl}/caja`;

  constructor(private http: HttpClient) {}

  resumenActual(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/resumen-actual`);
  }

  abrirCaja(montoInicial: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/abrir`, null, {
      params: { montoInicial }
    });
  }

  cerrarCaja(payload: { efectivoContado: number; montoInicial?: number; observaciones?: string }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/cerrar`, payload);
  }

  historial(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/historial`);
  }
}
