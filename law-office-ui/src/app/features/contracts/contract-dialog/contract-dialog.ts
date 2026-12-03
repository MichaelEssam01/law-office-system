import { Component, EventEmitter, Input, OnInit, OnChanges, SimpleChanges, Output, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormArray, Validators, FormGroup } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import {
  ContractDetailDto,
  ContractStatus,
  ContractSubDetails,
  ContractType,
  ContractPartyDto
} from '../../../core/services/contract.service';
import { PartyCapacity, PartyType } from '../../../core/services/case.service';
import { ClientService, Client } from '../../../core/services/client';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { AppStateService } from '../../../core/services/app-state.service';
import { UserManagementService } from '../../../core/services/user-management.service';
import { AutoSelectFilterDirective } from '../../../core/directives/auto-select-filter.directive';

@Component({
  selector: 'app-contract-dialog',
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
    CheckboxModule,
    TabsModule,
    TooltipModule,
    TranslateModule
  ],
  templateUrl: './contract-dialog.html'
})
export class ContractDialog implements OnInit, OnChanges {
  @Input() contract: ContractDetailDto | null = null;
  @Input() visible: boolean = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() onSave = new EventEmitter<any>();

  private fb = inject(FormBuilder);
  private clientService = inject(ClientService);
  private translate = inject(TranslateService);
  private userService = inject(UserManagementService);
  public appState = inject(AppStateService);

  activeTab = signal<number>(0);
  submitted = signal<boolean>(false);

  contractForm = this.fb.group({
    id: [null as string | null],
    contractNumber: [''],
    title: ['', Validators.required],
    status: [ContractStatus.InDrafting, Validators.required],
    agreementDate: [null as Date | null],
    startDate: [null as Date | null, Validators.required],
    closedDate: [null as Date | null],
    contractType: [null as ContractType | null, Validators.required],
    otherContractType: [''],
    saleScope: [null as string | null],
    saleRightType: [null as string | null],
    companyAction: [null as string | null],
    companyCategory: [null as string | null],
    companyLegalForm: [null as string | null],
    companyAmendmentItem: [null as string | null],
    fileNumber: [''],
    fileYear: [null as Date | null],
    fileColor: [''],
    notes: [''],
    clientId: [null as string | null, Validators.required],
    assignedLawyerId: [null as string | null],
    clientParties: this.fb.array([]),
    otherParties: this.fb.array([])
  });

  clients = signal<Client[]>([]);
  lawyers = signal<any[]>([]);
  statuses = signal<any[]>([]);
  contractTypes = signal<any[]>([]);
  partyCapacities = signal<any[]>([]);
  saleScopes = signal<any[]>([]);
  saleRightTypes = signal<any[]>([]);
  companyActions = signal<any[]>([]);
  companyCategories = signal<any[]>([]);
  personsLegalForms = signal<any[]>([]);
  capitalLegalForms = signal<any[]>([]);

  ContractStatus = ContractStatus;
  ContractType = ContractType;

  constructor() {
    effect(() => {
      const lang = this.appState.currentLang();
      this.translate.get('CONTRACTS.TITLE').subscribe(() => {
        this.initOptions();
      });
    });
  }

  async ngOnInit() {
    await Promise.all([this.loadClients(), this.loadLawyers()]);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['contract'] || changes['visible']) {
      if (this.visible) {
        this.submitted.set(false);
        this.activeTab.set(0);
        this.clientParties.clear();
        this.otherParties.clear();

        if (this.contract) {
          let parsedSub: ContractSubDetails = {};
          let otherText = this.contract.otherContractType || '';
          if (otherText.trim().startsWith('{')) {
            try {
              parsedSub = JSON.parse(otherText);
              otherText = '';
            } catch {
              // Keep as plain text if not valid JSON
            }
          }

          this.contractForm.patchValue({
            id: this.contract.id,
            contractNumber: this.contract.contractNumber,
            title: this.contract.title,
            status: this.contract.status,
            agreementDate: this.contract.agreementDate ? new Date(this.contract.agreementDate) : null,
            startDate: this.contract.startDate ? new Date(this.contract.startDate) : null,
            closedDate: this.contract.closedDate ? new Date(this.contract.closedDate) : null,
            contractType: this.contract.contractType,
            otherContractType: otherText,
            saleScope: parsedSub.saleScope || null,
            saleRightType: parsedSub.saleRightType || null,
            companyAction: parsedSub.companyAction || null,
            companyCategory: parsedSub.companyCategory || null,
            companyLegalForm: parsedSub.companyLegalForm || null,
            companyAmendmentItem: parsedSub.companyAmendmentItem || null,
            fileNumber: this.contract.fileNumber || '',
            fileYear: this.contract.fileYear ? new Date(this.contract.fileYear, 0, 1) : null,
            fileColor: this.contract.fileColor || '',
            notes: this.contract.notes || '',
            clientId: this.contract.clientId,
            assignedLawyerId: this.contract.assignedLawyerId || null
          });

          if (this.contract.parties && this.contract.parties.length > 0) {
            for (const p of this.contract.parties) {
              if (p.partyType === PartyType.Client) {
                this.addClientParty(p);
              } else {
                this.addOtherParty(p);
              }
            }
          }
        } else {
          this.contractForm.reset({
            status: ContractStatus.InDrafting,
            startDate: null,
            fileYear: null
          });
        }
      }
    }
  }

  initOptions() {
    this.statuses.set([
      { label: this.translate.instant('CONTRACTS.IN_DRAFTING'), value: ContractStatus.InDrafting },
      { label: this.translate.instant('CONTRACTS.FINISHED'), value: ContractStatus.Finished }
    ]);

    this.contractTypes.set([
      { label: this.translate.instant('CONTRACTS.TYPES.SALE'), value: ContractType.Sale },
      { label: this.translate.instant('CONTRACTS.TYPES.GIFT'), value: ContractType.Gift },
      { label: this.translate.instant('CONTRACTS.TYPES.MORTGAGE'), value: ContractType.Mortgage },
      { label: this.translate.instant('CONTRACTS.TYPES.AMICABLE_PARTITION'), value: ContractType.AmicablePartition },
      { label: this.translate.instant('CONTRACTS.TYPES.LEASE'), value: ContractType.Lease },
      { label: this.translate.instant('CONTRACTS.TYPES.USUFRUCT'), value: ContractType.Usufruct },
      { label: this.translate.instant('CONTRACTS.TYPES.PARTNERSHIP'), value: ContractType.Partnership },
      { label: this.translate.instant('CONTRACTS.TYPES.CONTRACTING'), value: ContractType.Contracting },
      { label: this.translate.instant('CONTRACTS.TYPES.CONSULTING'), value: ContractType.Consulting },
      { label: this.translate.instant('CONTRACTS.TYPES.EXPLOITATION'), value: ContractType.Exploitation },
      { label: this.translate.instant('CONTRACTS.TYPES.EMPLOYMENT'), value: ContractType.Employment },
      { label: this.translate.instant('CONTRACTS.TYPES.MARRIAGE'), value: ContractType.Marriage },
      { label: this.translate.instant('CONTRACTS.TYPES.OTHER'), value: ContractType.Other }
    ]);

    this.partyCapacities.set([
      { label: this.translate.instant('CONTRACTS.CAPACITIES.ISSUED_BY'), value: PartyCapacity.Plaintiff },
      { label: this.translate.instant('CONTRACTS.CAPACITIES.ISSUED_TO'), value: PartyCapacity.Defendant }
    ]);

    this.saleScopes.set([
      { label: this.translate.instant('CONTRACTS.SALE_SCOPES.SHARE'), value: 'SHARE' },
      { label: this.translate.instant('CONTRACTS.SALE_SCOPES.FULL'), value: 'FULL' }
    ]);

    this.saleRightTypes.set([
      { label: this.translate.instant('CONTRACTS.SALE_RIGHT_TYPES.BARE_OWNERSHIP'), value: 'BARE_OWNERSHIP' },
      { label: this.translate.instant('CONTRACTS.SALE_RIGHT_TYPES.USUFRUCT'), value: 'USUFRUCT' },
      { label: this.translate.instant('CONTRACTS.SALE_RIGHT_TYPES.BARE_AND_USUFRUCT'), value: 'BARE_AND_USUFRUCT' }
    ]);

    this.companyActions.set([
      { label: this.translate.instant('CONTRACTS.COMPANY_ACTIONS.FORMATION'), value: 'FORMATION' },
      { label: this.translate.instant('CONTRACTS.COMPANY_ACTIONS.AMENDMENT'), value: 'AMENDMENT' },
      { label: this.translate.instant('CONTRACTS.COMPANY_ACTIONS.LIQUIDATION'), value: 'LIQUIDATION' }
    ]);

    this.companyCategories.set([
      { label: this.translate.instant('CONTRACTS.COMPANY_CATEGORIES.PERSONS'), value: 'PERSONS' },
      { label: this.translate.instant('CONTRACTS.COMPANY_CATEGORIES.CAPITAL'), value: 'CAPITAL' }
    ]);

    this.personsLegalForms.set([
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.SOLIDARITY'), value: 'SOLIDARITY' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.LIMITED_PARTNERSHIP'), value: 'LIMITED_PARTNERSHIP' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.JOINT_VENTURE'), value: 'JOINT_VENTURE' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.DE_FACTO'), value: 'DE_FACTO' }
    ]);

    this.capitalLegalForms.set([
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.JOINT_STOCK'), value: 'JOINT_STOCK' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.LLC'), value: 'LLC' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.PARTNERSHIP_LIMITED_BY_SHARES'), value: 'PARTNERSHIP_LIMITED_BY_SHARES' },
      { label: this.translate.instant('CONTRACTS.COMPANY_LEGAL_FORMS.ONE_PERSON'), value: 'ONE_PERSON' }
    ]);
  }

  getCompanyLegalForms(): any[] {
    const action = this.contractForm.get('companyAction')?.value;
    if (action === 'FORMATION') {
      const cat = this.contractForm.get('companyCategory')?.value;
      if (cat === 'PERSONS') return this.personsLegalForms();
      if (cat === 'CAPITAL') return this.capitalLegalForms();
      return [];
    }
    if (action === 'AMENDMENT') {
      return [...this.capitalLegalForms(), ...this.personsLegalForms()];
    }
    return [];
  }

  getCompanyAmendmentItems(): any[] {
    const items = [
      { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.PARTIES'), value: 'PARTIES' },
      { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.TRADE_NAME'), value: 'TRADE_NAME' },
      { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.CAPITAL'), value: 'CAPITAL' },
      { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.PURPOSE'), value: 'PURPOSE' },
      { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.MANAGEMENT_SIGNING'), value: 'MANAGEMENT_SIGNING' }
    ];

    const legalForm = this.contractForm.get('companyLegalForm')?.value;
    if (legalForm === 'JOINT_STOCK') {
      items.push(
        { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.BOARD_FORMATION'), value: 'BOARD_FORMATION' },
        { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.BOARD_POWERS'), value: 'BOARD_POWERS' },
        { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.BOARD_TERM'), value: 'BOARD_TERM' }
      );
    } else if (legalForm === 'LLC') {
      items.push(
        { label: this.translate.instant('CONTRACTS.COMPANY_AMENDMENT_ITEMS.CHANGE_MANAGER'), value: 'CHANGE_MANAGER' }
      );
    }
    return items;
  }

  onContractTypeChange() {
    this.contractForm.patchValue({
      otherContractType: '',
      saleScope: null,
      saleRightType: null,
      companyAction: null,
      companyCategory: null,
      companyLegalForm: null,
      companyAmendmentItem: null
    });
  }

  onSaleScopeChange() {
    this.contractForm.patchValue({ saleRightType: null });
  }

  onCompanyActionChange() {
    this.contractForm.patchValue({
      companyCategory: null,
      companyLegalForm: null,
      companyAmendmentItem: null
    });
  }

  onCompanyCategoryChange() {
    this.contractForm.patchValue({ companyLegalForm: null });
  }

  onCompanyLegalFormChange() {
    this.contractForm.patchValue({ companyAmendmentItem: null });
  }

  get clientParties(): FormArray {
    return this.contractForm.get('clientParties') as FormArray;
  }

  get otherParties(): FormArray {
    return this.contractForm.get('otherParties') as FormArray;
  }

  addClientParty(data?: ContractPartyDto) {
    let otherPersons: { personName: string; lawyerName: string }[] = [];
    if (data?.otherPersonName) {
      try {
        const parsed = JSON.parse(data.otherPersonName);
        if (Array.isArray(parsed)) otherPersons = parsed;
      } catch {
        otherPersons = [{ personName: data.otherPersonName, lawyerName: data.otherLawyerName || '' }];
      }
    }
    const othersArray = this.fb.array(
      otherPersons.map(o => this.fb.group({
        personName: [o.personName || ''],
        lawyerName: [o.lawyerName || '']
      }))
    );

    const group = this.fb.group({
      clientId: [data?.clientId || null, Validators.required],
      name: [data?.name || ''],
      capacity: [data?.capacity ?? PartyCapacity.Other, Validators.required],
      hasSameCapacityOthers: [data?.hasSameCapacityOthers || false],
      otherPersons: othersArray
    });

    if (data?.hasSameCapacityOthers && othersArray.length === 0) {
      this.addOtherPersonToParty(group);
    }
    this.clientParties.push(group);
  }

  removeClientParty(index: number) {
    this.clientParties.removeAt(index);
  }

  getOtherPersonsArray(partyGroup: any): FormArray {
    return partyGroup.get('otherPersons') as FormArray;
  }

  onSameCapacityOthersChange(partyGroup: any, checked: boolean) {
    const arr = this.getOtherPersonsArray(partyGroup);
    if (checked && arr.length === 0) {
      this.addOtherPersonToParty(partyGroup);
    }
  }

  addOtherPersonToParty(partyGroup: any) {
    const arr = this.getOtherPersonsArray(partyGroup);
    arr.push(this.fb.group({
      personName: [''],
      lawyerName: ['']
    }));
  }

  removeOtherPersonFromParty(partyGroup: any, index: number) {
    const arr = this.getOtherPersonsArray(partyGroup);
    arr.removeAt(index);
  }

  addOtherParty(data?: ContractPartyDto) {
    const group = this.fb.group({
      name: [data?.name || '', Validators.required],
      capacity: [data?.capacity ?? PartyCapacity.Other, Validators.required],
      opponentLawyerName: [data?.opponentLawyerName || '']
    });
    this.otherParties.push(group);
  }

  removeOtherParty(index: number) {
    this.otherParties.removeAt(index);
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
    if (this.activeTab() < 2) {
      this.activeTab.set(this.activeTab() + 1);
    }
  }

  prevTab() {
    if (this.activeTab() > 0) {
      this.activeTab.set(this.activeTab() - 1);
    }
  }

  isFieldInvalid(fieldName: string): boolean {
    const control = this.contractForm.get(fieldName);
    return !!(control && control.invalid && (this.submitted() || control.touched));
  }

  isPartyFieldInvalid(group: any, controlName: string): boolean {
    const ctrl = group?.get?.(controlName);
    return !!(ctrl && ctrl.invalid && (this.submitted() || ctrl.touched));
  }

  hasTabErrors(tabIndex: number): boolean {
    if (tabIndex === 0) {
      const fields = ['title', 'status', 'startDate', 'contractType', 'clientId'];
      return fields.some(f => this.isFieldInvalid(f));
    }
    if (tabIndex === 1) {
      const clientErr = this.clientParties.invalid && (this.submitted() || this.clientParties.touched);
      const otherErr = this.otherParties.invalid && (this.submitted() || this.otherParties.touched);
      return clientErr || otherErr;
    }
    return false;
  }

  save() {
    this.submitted.set(true);
    if (this.contractForm.invalid) {
      this.contractForm.markAllAsTouched();
      if (this.hasTabErrors(0)) {
        this.activeTab.set(0);
      } else if (this.hasTabErrors(1)) {
        this.activeTab.set(1);
      }
      return;
    }

    const raw = this.contractForm.value;
    const parties: ContractPartyDto[] = [];

    for (const cp of (raw.clientParties as any[]) || []) {
      const selectedClient = this.clients().find(c => c.id === cp.clientId);
      const otherList = (cp.otherPersons || []).filter((o: any) => o.personName || o.lawyerName);
      parties.push({
        partyType: PartyType.Client,
        clientId: cp.clientId || null,
        name: selectedClient ? selectedClient.fullName : (cp.name || ''),
        capacity: cp.capacity ?? PartyCapacity.Other,
        hasSameCapacityOthers: !!cp.hasSameCapacityOthers,
        otherPersonName: cp.hasSameCapacityOthers && otherList.length > 0 ? JSON.stringify(otherList) : null,
        otherLawyerName: cp.hasSameCapacityOthers && otherList.length > 0 ? otherList.map((o: any) => o.lawyerName).filter(Boolean).join('، ') : null
      });
    }

    for (const op of (raw.otherParties as any[]) || []) {
      if (!op.name && !op.opponentLawyerName) continue;
      parties.push({
        partyType: PartyType.Opponent,
        name: op.name || '',
        capacity: op.capacity ?? PartyCapacity.Other,
        hasSameCapacityOthers: false,
        opponentLawyerName: op.opponentLawyerName || null
      });
    }

    let otherContractTypeValue: string | null = null;
    if (raw.contractType === ContractType.Other) {
      otherContractTypeValue = raw.otherContractType || null;
    } else if (raw.contractType === ContractType.Sale || raw.contractType === ContractType.Gift) {
      if (raw.saleScope || raw.saleRightType) {
        const sub: ContractSubDetails = {
          saleScope: raw.saleScope || null,
          saleRightType: raw.saleRightType || null
        };
        otherContractTypeValue = JSON.stringify(sub);
      }
    } else if (raw.contractType === ContractType.Partnership) {
      if (raw.companyAction || raw.companyCategory || raw.companyLegalForm || raw.companyAmendmentItem) {
        const sub: ContractSubDetails = {
          companyAction: raw.companyAction || null,
          companyCategory: raw.companyCategory || null,
          companyLegalForm: raw.companyLegalForm || null,
          companyAmendmentItem: raw.companyAmendmentItem || null
        };
        otherContractTypeValue = JSON.stringify(sub);
      }
    }

    const payload = {
      id: raw.id,
      contractNumber: raw.contractNumber,
      title: raw.title,
      status: raw.status,
      agreementDate: raw.agreementDate,
      startDate: raw.startDate,
      closedDate: raw.closedDate,
      contractType: raw.contractType,
      otherContractType: otherContractTypeValue,
      fileNumber: raw.fileNumber,
      fileYear: raw.fileYear instanceof Date ? raw.fileYear.getFullYear() : (raw.fileYear ? Number(raw.fileYear) : null),
      fileColor: raw.fileColor,
      notes: raw.notes,
      clientId: raw.clientId,
      assignedLawyerId: raw.assignedLawyerId || null,
      parties
    };

    this.onSave.emit(payload);
  }
}

