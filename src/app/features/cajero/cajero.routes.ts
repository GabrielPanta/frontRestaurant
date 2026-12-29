import { Routes } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { CajeroComponent } from './cajero.component';
import { ParaLlevarComponent } from '../para-llevar/para-llevar.component';

@Component({
  standalone: true,
  template: `<h2>Panel Cajero</h2>`
})
class CajeroHomeComponent {}

export const CAJERO_ROUTES: Routes = [
  { path: '', component: CajeroHomeComponent },
  {path:'pedido',component:CajeroComponent},
  { path: 'para-llevar', component: ParaLlevarComponent }
];
