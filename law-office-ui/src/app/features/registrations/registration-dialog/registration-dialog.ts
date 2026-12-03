import { Component, EventEmitter, Input, OnInit, OnChanges, SimpleChanges, Output, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormArray, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import {
  RegistrationDetailDto,
  RegistrationRequestType,
  RegistrationProcedureType,
  RegistrationProcedureDto,
  RegistrationCategory,
  RegistrationUrgency,
  RegistrationMeta
} from '../../../core/services/registration.service';
import { ClientService, Client } from '../../../core/services/client';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { AppStateService } from '../../../core/services/app-state.service';
import { UserManagementService } from '../../../core/services/user-management.service';
import { AutoSelectFilterDirective } from '../../../core/directives/auto-select-filter.directive';

@Component({
  selector: 'app-registration-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    SelectModule,
    AutoSelectFilterDirective,
    DatePickerModule,
    TabsModule,
    TooltipModule,
    TranslateModule
  ],
  templateUrl: './registration-dialog.html'
})
export class RegistrationDialog implements OnInit, OnChanges {
  @Input() registration: RegistrationDetailDto | null = null;
  @Input() visible: boolean = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() onSave = new EventEmitter<any>();

  private fb = inject(FormBuilder);
  private clientService = inject(ClientService);
  private translate = inject(TranslateService);
  private userService = inject(UserManagementService);
  public appState = inject(AppStateService);

  activeTab = signal<number>(0);
  expandedProcedureIndex = signal<number>(0);
  submitted = signal<boolean>(false);

  registrationForm = this.fb.group({
    id: [null as string | null],
    registrationNumber: [''],
    category: ['REAL_ESTATE' as RegistrationCategory, Validators.required],
    urgency: ['NORMAL' as RegistrationUrgency | null],
    authorityName: ['', Validators.required],
    requestType: [null as RegistrationRequestType | null, Validators.required],
    otherRequestType: [''],
    fileNumber: [''],
    fileYear: [null as Date | null],
    fileColor: [''],
    resultNumber: [''],
    resultDate: [null as Date | null],
    resultAuthority: [''],
    notes: [''],
    clientId: [null as string | null, Validators.required],
    assignedLawyerId: [null as string | null],
    procedures: this.fb.array([])
  });

  clients = signal<Client[]>([]);
  lawyers = signal<any[]>([]);
  categories = signal<any[]>([]);
  urgencies = signal<any[]>([]);
  realEstateRequestTypes = signal<any[]>([]);
  otherRequestTypes = signal<any[]>([]);

  RegistrationRequestType = RegistrationRequestType;
  RegistrationProcedureType = RegistrationProcedureType;

  readonly realEstateProcedureStages = [
    { type: RegistrationProcedureType.Survey, labelKey: 'REGISTRATIONS.PROCEDURES.SURVEY', icon: 'pi pi-map' },
    { type: RegistrationProcedureType.Application, labelKey: 'REGISTRATIONS.PROCEDURES.APPLICATION', icon: 'pi pi-file' },
    { type: RegistrationProcedureType.DraftProject, labelKey: 'REGISTRATIONS.PROCEDURES.DRAFT_PROJECT', icon: 'pi pi-file-edit' },
    { type: RegistrationProcedureType.TechnicalReview, labelKey: 'REGISTRATIONS.PROCEDURES.TECHNICAL_REVIEW', icon: 'pi pi-cog' },
    { type: RegistrationProcedureType.FinancialReview, labelKey: 'REGISTRATIONS.PROCEDURES.FINANCIAL_REVIEW', icon: 'pi pi-wallet' }
  ];

  readonly otherProcedureStages = [
    { type: RegistrationProcedureType.Application, labelKey: 'REGISTRATIONS.PROCEDURES.APPLICATION', icon: 'pi pi-file' },
    { type: RegistrationProcedureType.FollowUp, labelKey: 'REGISTRATIONS.PROCEDURES.FOLLOW_UP', icon: 'pi pi-sync' },
    { type: RegistrationProcedureType.Review, labelKey: 'REGISTRATIONS.PROCEDURES.REVIEW', icon: 'pi pi-check-square' }
  ];

  get currentProcedureStages() {
    return this.registrationForm.get('category')?.value === 'OTHER'
      ? this.otherProcedureStages
      : this.realEstateProcedureStages;
  }

  constructor() {
    effect(() => {
      const lang = this.appState.currentLang();
      this.translate.get('REGISTRATIONS.TITLE').subscribe(() => {
        this.initOptions();
      });
    });
  }

  async ngOnInit() {
    await Promise.all([this.loadClients(), this.loadLawyers()]);
  }

  get procedures(): FormArray {
    return this.registrationForm.get('procedures') as FormArray;
  }

  initProcedureControls(existingProcedures?: RegistrationProcedureDto[]) {
    this.procedures.clear();
    for (const stage of this.currentProcedureStages) {
      const found = existingProcedures?.find(p => p.procedureType === stage.type);
      this.procedures.push(this.fb.group({
        procedureType: [stage.type],
        startDate: [found?.startDate ? new Date(found.startDate) : null],
        completedWork: [found?.completedWork || ''],
        obstacles: [found?.obstacles || ''],
        requiredAction: [found?.requiredAction || ''],
        responsibleLawyerId: [found?.responsibleLawyerId || null],
        notes: [found?.notes || '']
      }));
    }

    let firstIncomplete = 0;
    for (let i = 0; i < this.procedures.length; i++) {
      if (this.isProcedureFilled(i)) {
        firstIncomplete = Math.min(i + 1, this.procedures.length - 1);
      } else {
        break;
      }
    }
    this.expandedProcedureIndex.set(firstIncomplete);
  }

  isProcedureFilled(index: number): boolean {
    const group = this.procedures.at(index);
    if (!group) return false;
    const v = group.value;
    return !!(
      v.startDate ||
      v.responsibleLawyerId ||
      (v.completedWork && String(v.completedWork).trim()) ||
      (v.obstacles && String(v.obstacles).trim()) ||
      (v.requiredAction && String(v.requiredAction).trim()) ||
      (v.notes && String(v.notes).trim())
    );
  }

  isProcedureUnlocked(index: number): boolean {
    if (index === 0) return true;
    return this.isProcedureFilled(index - 1) || this.isProcedureFilled(index);
  }

  toggleProcedureStep(index: number) {
    if (!this.isProcedureUnlocked(index)) return;
    this.expandedProcedureIndex.set(this.expandedProcedureIndex() === index ? -1 : index);
  }

  goToNextProcedureStep(index: number) {
    if (index + 1 < this.procedures.length && this.isProcedureUnlocked(index + 1)) {
      this.expandedProcedureIndex.set(index + 1);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['registration'] || changes['visible']) {
      if (this.visible) {
        this.submitted.set(false);
        this.activeTab.set(0);

        if (this.registration) {
          let category: RegistrationCategory = 'REAL_ESTATE';
          let urgency: RegistrationUrgency | null = null;
          let otherText = this.registration.otherRequestType || '';

          if (otherText.trim().startsWith('{')) {
            try {
              const meta: RegistrationMeta = JSON.parse(otherText);
              category = meta.category || 'REAL_ESTATE';
              urgency = meta.urgency || null;
              otherText = meta.otherText || '';
            } catch {
              // Keep as plain text
            }
          } else if (
            this.registration.requestType === RegistrationRequestType.CommercialRegistry ||
            this.registration.requestType === RegistrationRequestType.Trademark ||
            this.registration.requestType === RegistrationRequestType.IntellectualProperty ||
            this.registration.requestType === RegistrationRequestType.Patent
          ) {
            category = 'OTHER';
            urgency = 'NORMAL';
          }

          this.registrationForm.patchValue({
            id: this.registration.id,
            registrationNumber: this.registration.registrationNumber,
            category,
            urgency,
            authorityName: this.registration.authorityName,
            requestType: this.registration.requestType,
            otherRequestType: otherText,
            fileNumber: this.registration.fileNumber || '',
            fileYear: this.registration.fileYear ? new Date(this.registration.fileYear, 0, 1) : null,
            fileColor: this.registration.fileColor || '',
            resultNumber: this.registration.resultNumber || '',
            resultDate: this.registration.resultDate ? new Date(this.registration.resultDate) : null,
            resultAuthority: this.registration.resultAuthority || '',
            notes: this.registration.notes || '',
            clientId: this.registration.clientId,
            assignedLawyerId: this.registration.assignedLawyerId || null
          });
          this.initProcedureControls(this.registration.procedures);
        } else {
          this.registrationForm.reset({
            category: 'REAL_ESTATE',
            urgency: null,
            fileYear: null
          });
          this.initProcedureControls();
        }
      }
    }
  }

  initOptions() {
    this.categories.set([
      { label: this.translate.instant('REGISTRATIONS.CATEGORIES.REAL_ESTATE'), value: 'REAL_ESTATE' },
      { label: this.translate.instant('REGISTRATIONS.CATEGORIES.OTHER'), value: 'OTHER' }
    ]);

    this.urgencies.set([
      { label: this.translate.instant('REGISTRATIONS.URGENCIES.NORMAL'), value: 'NORMAL' },
      { label: this.translate.instant('REGISTRATIONS.URGENCIES.URGENT'), value: 'URGENT' },
      { label: this.translate.instant('REGISTRATIONS.URGENCIES.VERY_URGENT'), value: 'VERY_URGENT' }
    ]);

    this.realEstateRequestTypes.set([
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.INHERITANCE_PUBLICATION'), value: RegistrationRequestType.InheritancePublication },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.BARE_OWNERSHIP_SALE'), value: RegistrationRequestType.BareOwnershipSale },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.USUFRUCT_SALE'), value: RegistrationRequestType.UsufructSale },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.FULL_OWNERSHIP_SALE'), value: RegistrationRequestType.FullOwnershipSale },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.LEASE'), value: RegistrationRequestType.Lease },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.MORTGAGE'), value: RegistrationRequestType.Mortgage },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.AMICABLE_PARTITION'), value: RegistrationRequestType.AmicablePartition },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.PETITION_PUBLICATION'), value: RegistrationRequestType.PetitionPublication },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.JUDGMENT_PUBLICATION'), value: RegistrationRequestType.JudgmentPublication },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.OTHER'), value: RegistrationRequestType.Other }
    ]);

    this.otherRequestTypes.set([
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.COMMERCIAL_REGISTRY'), value: RegistrationRequestType.CommercialRegistry },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.TRADEMARK'), value: RegistrationRequestType.Trademark },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.INTELLECTUAL_PROPERTY'), value: RegistrationRequestType.IntellectualProperty },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.PATENT'), value: RegistrationRequestType.Patent },
      { label: this.translate.instant('REGISTRATIONS.REQUEST_TYPES.OTHER'), value: RegistrationRequestType.Other }
    ]);
  }

  getRequestTypeOptions(): any[] {
    return this.registrationForm.get('category')?.value === 'OTHER'
      ? this.otherRequestTypes()
      : this.realEstateRequestTypes();
  }

  onCategoryChange() {
    const cat = this.registrationForm.get('category')?.value as RegistrationCategory;
    this.registrationForm.patchValue({
      requestType: null,
      otherRequestType: '',
      urgency: cat === 'OTHER' ? 'NORMAL' : null
    });
    this.initProcedureControls();
  }

  async loadClients() {
    try {
      this.clients.set(await this.clientService.getClients());
    } catch (error) {
      console.error('Error loading clients:', error);
    }
  }

  async loadLawyers() {
    try {
      const users = await this.userService.getUsers();
      this.lawyers.set(users.filter(u => u.role === 'Lawyer' || u.role === 'Admin'));
    } catch (error) {
      console.error('Error loading lawyers:', error);
    }
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  nextTab() {
    if (this.activeTab() < 3) {
      this.activeTab.set(this.activeTab() + 1);
    }
  }

  prevTab() {
    if (this.activeTab() > 0) {
      this.activeTab.set(this.activeTab() - 1);
    }
  }

  isFieldInvalid(fieldName: string): boolean {
    const control = this.registrationForm.get(fieldName);
    return !!(control && control.invalid && (this.submitted() || control.touched));
  }

  hasTabErrors(tabIndex: number): boolean {
    if (tabIndex === 0) {
      const fields = ['authorityName', 'requestType', 'clientId'];
      return fields.some(f => this.isFieldInvalid(f));
    }
    return false;
  }

  save() {
    this.submitted.set(true);
    if (this.registrationForm.invalid) {
      this.registrationForm.markAllAsTouched();
      if (this.hasTabErrors(0)) {
        this.activeTab.set(0);
      }
      return;
    }

    const raw = this.registrationForm.value;
    const procedures: RegistrationProcedureDto[] = ((raw.procedures as any[]) || [])
      .filter(p => p.startDate || p.completedWork || p.obstacles || p.requiredAction || p.responsibleLawyerId || p.notes)
      .map(p => ({
        procedureType: p.procedureType,
        startDate: p.startDate || null,
        completedWork: p.completedWork || null,
        obstacles: p.obstacles || null,
        requiredAction: p.requiredAction || null,
        responsibleLawyerId: p.responsibleLawyerId || null,
        notes: p.notes || null
      }));

    let otherRequestTypeValue: string | null = null;
    if (raw.category === 'OTHER') {
      const meta: RegistrationMeta = {
        category: 'OTHER',
        urgency: (raw.urgency as RegistrationUrgency) || 'NORMAL',
        otherText: raw.requestType === RegistrationRequestType.Other ? (raw.otherRequestType || null) : null
      };
      otherRequestTypeValue = JSON.stringify(meta);
    } else if (raw.requestType === RegistrationRequestType.Other) {
      otherRequestTypeValue = raw.otherRequestType || null;
    }

    const payload = {
      id: raw.id,
      registrationNumber: raw.registrationNumber,
      authorityName: raw.authorityName,
      requestType: raw.requestType,
      otherRequestType: otherRequestTypeValue,
      fileNumber: raw.fileNumber,
      fileYear: raw.fileYear instanceof Date ? raw.fileYear.getFullYear() : (raw.fileYear ? Number(raw.fileYear) : null),
      fileColor: raw.fileColor,
      resultNumber: raw.resultNumber,
      resultDate: raw.resultDate,
      resultAuthority: raw.resultAuthority,
      notes: raw.notes,
      clientId: raw.clientId,
      assignedLawyerId: raw.assignedLawyerId || null,
      procedures
    };

    this.onSave.emit(payload);
  }
}

