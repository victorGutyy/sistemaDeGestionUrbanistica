import { BadRequestException } from '@nestjs/common';
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { CLAVE_GERENTE, PERMISOS, ROLES_SISTEMA } from '../auth/permisos.js';
import { PERMISOS_KEY } from '../auth/roles.decorator.js';
import { DesprendiblesNominaController } from './desprendibles-nomina.controller.js';

const permisoDe = (metodo: keyof DesprendiblesNominaController) => Reflect.getMetadata(PERMISOS_KEY, DesprendiblesNominaController.prototype[metodo]) as string[] | undefined;
const permisosDe = (clave: string) => ROLES_SISTEMA.find((rol) => rol.clave === clave)?.permisos ?? [];

describe('DesprendiblesNominaController: permisos (CC-14)', () => {
  it('emitir (asignar número) lo hace quien liquida la nómina y ver el PDF, quien la consulta', () => {
    expect(permisoDe('emitir')).toEqual([PERMISOS.NOMINA_GESTIONAR]);
    expect(permisoDe('pdf')).toEqual([PERMISOS.NOMINA_VER]);
  });

  it('CC-14 RF-PER-34: adjuntar y anular el soporte firmado piden gestionar; abrirlo pide ver', () => {
    expect(permisoDe('adjuntarSoporte')).toEqual([PERMISOS.NOMINA_GESTIONAR]);
    expect(permisoDe('anularSoporte')).toEqual([PERMISOS.NOMINA_GESTIONAR]);
    expect(permisoDe('verSoporte')).toEqual([PERMISOS.NOMINA_VER]);
  });

  it('toda ruta del controlador declara un permiso', () => {
    const metodos = Object.getOwnPropertyNames(DesprendiblesNominaController.prototype).filter((nombre) => nombre !== 'constructor');
    expect(metodos.length).toBe(5);
    for (const metodo of metodos) expect(permisoDe(metodo as keyof DesprendiblesNominaController), metodo).toBeDefined();
  });

  it('el gerente y el administrador pueden; el contratista SST y Consulta no', () => {
    expect(permisosDe(CLAVE_GERENTE)).toContain(PERMISOS.NOMINA_GESTIONAR);
    expect(permisosDe('ADMINISTRADOR')).toContain(PERMISOS.NOMINA_GESTIONAR);
    for (const clave of ['CONTRATISTA_SST', 'CONSULTA']) {
      expect(permisosDe(clave), clave).not.toContain(PERMISOS.NOMINA_VER);
      expect(permisosDe(clave), clave).not.toContain(PERMISOS.NOMINA_GESTIONAR);
    }
  });

  it('el PDF rechaza una lista vacía o con identificadores que no son UUID', async () => {
    const servicio = { generarPdf: vi.fn() };
    const controlador = new DesprendiblesNominaController(servicio as never, {} as never);
    const res = { set: vi.fn(), send: vi.fn() };
    await expect(controlador.pdf(undefined, res as never)).rejects.toBeInstanceOf(BadRequestException);
    await expect(controlador.pdf('no-es-uuid', res as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(servicio.generarPdf).not.toHaveBeenCalled();
  });
});
