import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Portada } from './portada';

describe('Portada', () => {
  let component: Portada;
  let fixture: ComponentFixture<Portada>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Portada],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Portada);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
