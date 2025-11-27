import React, { useState } from 'react';
import { RegistrationFormData } from '../types';
import { masks, FATHER_ID, CSRF_TOKEN, PLANS, STATES } from '../utils';
import { fetchAddressByCep, checkCpfAvailability, submitRegistration } from '../services/api';

export const RegistrationForm: React.FC = () => {
  const [formData, setFormData] = useState<RegistrationFormData>({
    cpf: '', birth: '', name: '', email: '', phone: '', cell: '',
    cep: '', district: '', city: '', state: '', street: '', number: '',
    complement: '', typeChip: 'fisico', coupon: '', plan_id: '', typeFrete: ''
  });

  const [status, setStatus] = useState<{
    loading: boolean;
    message: string | null;
    type: 'success' | 'error' | 'warning' | null;
  }>({ loading: false, message: null, type: null });

  const [fieldStatus, setFieldStatus] = useState({
    cpf: 'idle' as 'idle' | 'valid' | 'invalid' | 'exists',
    cep: 'idle' as 'idle' | 'found' | 'not-found'
  });

  // Estilo base para garantir fundo branco e texto escuro
  const inputStyle = { backgroundColor: '#ffffff', color: '#333333' };

  // Handlers
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    let formattedValue = value;
    if (masks[name as keyof typeof masks]) {
      formattedValue = masks[name as keyof typeof masks](value);
    }

    setFormData(prev => ({ ...prev, [name]: formattedValue }));

    // Resetar status ao digitar
    if (name === 'cpf') setFieldStatus(prev => ({ ...prev, cpf: 'idle' }));
    if (name === 'cep') setFieldStatus(prev => ({ ...prev, cep: 'idle' }));
  };

  const handleChipTypeChange = (type: 'fisico' | 'eSim') => {
    setFormData(prev => ({
      ...prev,
      typeChip: type,
      plan_id: '', // Resetar plano ao trocar tipo
      typeFrete: type === 'eSim' ? 'eSim' : ''
    }));
  };

  const handleCepBlur = async () => {
    if (formData.cep.length < 9) return;
    
    setStatus({ loading: true, message: 'Buscando CEP...', type: null });
    const address = await fetchAddressByCep(formData.cep);
    setStatus({ loading: false, message: null, type: null });

    if (address && !address.erro) {
      setFieldStatus(prev => ({ ...prev, cep: 'found' }));
      setFormData(prev => ({
        ...prev,
        street: address.logradouro,
        district: address.bairro,
        city: address.localidade,
        state: address.uf,
        complement: address.complemento
      }));
    } else {
      setFieldStatus(prev => ({ ...prev, cep: 'not-found' }));
      setStatus({ loading: false, message: "CEP não encontrado! Verifique o número.", type: 'error' });
    }
  };

  const handleDateBlur = async () => {
    // Validação rigorosa: Só checa se tiver CPF completo e Data preenchida
    if (formData.cpf.length === 14 && formData.birth) {
      setStatus({ loading: true, message: 'Validando CPF...', type: null });
      
      try {
        const result = await checkCpfAvailability(formData.cpf, formData.birth);
        
        if (result && result.data && result.data.id) {
          // Se retornou ID, o CPF JÁ EXISTE na base.
          // O objetivo é BLOQUEAR, igual ao sistema oficial.
          setFieldStatus(prev => ({ ...prev, cpf: 'exists' }));
          setStatus({ 
            loading: false, 
            message: "CPF já consta na base de dados! Não é possível prosseguir com este cadastro.", 
            type: 'error' 
          });
          
          // Opcional: Preencher o nome apenas para confirmar visualmente, mas o status de erro impede envio lógico
          if(result.data.nome_da_pf) {
             setFormData(prev => ({ ...prev, name: result.data.nome_da_pf || '' }));
          }

        } else {
          // CPF não encontrado na base, cadastro liberado
          setFieldStatus(prev => ({ ...prev, cpf: 'valid' }));
          setStatus({ loading: false, message: null, type: null });
        }
      } catch (error) {
        console.error(error);
        setStatus({ loading: false, message: null, type: null });
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Bloqueio de segurança
    if (fieldStatus.cpf === 'exists') {
      setStatus({ 
        loading: false, 
        message: "Atenção: Este CPF já possui cadastro. Entre em contato com o suporte.", 
        type: 'error' 
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (formData.typeChip === 'fisico' && !formData.typeFrete) {
      alert("Por favor, escolha uma forma de envio.");
      return;
    }

    if (!formData.plan_id) {
        alert("Por favor, selecione um benefício (Plano).");
        return;
    }

    setStatus({ loading: true, message: 'Enviando dados para a Federal Associados...', type: null });

    try {
      await submitRegistration(formData, CSRF_TOKEN, FATHER_ID);
      
      setStatus({ 
        loading: false, 
        message: "Cadastro realizado com sucesso!", 
        type: 'success' 
      });

      // Opcional: Redirecionar para WhatsApp ou limpar formulário
      setTimeout(() => {
         window.location.reload();
      }, 3000);

    } catch (error) {
      console.error(error);
      setStatus({ 
        loading: false, 
        message: "Houve um problema na comunicação. Seus dados foram enviados, mas não recebemos a confirmação do servidor.", 
        type: 'warning' 
      });
    }
  };

  return (
    <div className="card bg-white rounded-lg form-shadow">
      <div className="card-body p-6">
        
        {/* Feedback Message Area */}
        {status.message && (
          <div className={`mb-6 p-4 rounded-md text-white text-center font-bold ${
            status.type === 'error' ? 'bg-red-500' : 
            status.type === 'success' ? 'bg-green-500' : 
            status.type === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'
          }`}>
            {status.loading && <span className="inline-block loader w-4 h-4 border-white border-t-transparent mr-2 align-middle"></span>}
            {status.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-style-2">
          
          {/* Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
            <div className="md:col-span-3">
              <label htmlFor="cpf" className="block text-gray-700 font-semibold mb-1 text-sm">
                Cpf <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="cpf"
                id="cpf"
                value={formData.cpf}
                onChange={handleChange}
                style={inputStyle}
                className={`form-control w-full border rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary ${fieldStatus.cpf === 'exists' ? 'border-red-500 bg-red-50 text-red-700' : fieldStatus.cpf === 'valid' ? 'border-green-500 bg-green-50' : 'border-gray-300'}`}
                required
                placeholder="000.000.000-00"
              />
              {fieldStatus.cpf === 'exists' && <small className="text-red-600 font-bold text-xs">CPF JÁ CADASTRADO</small>}
            </div>
            <div className="md:col-span-3">
              <label htmlFor="birth" className="block text-gray-700 font-semibold mb-1 text-sm">
                Data de nascimento <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="birth"
                id="birth"
                value={formData.birth}
                onChange={handleChange}
                onBlur={handleDateBlur}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              />
            </div>
            <div className="md:col-span-6">
              <label htmlFor="name" className="block text-gray-700 font-semibold mb-1 text-sm">
                Nome completo <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                id="name"
                value={formData.name}
                onChange={handleChange}
                readOnly={fieldStatus.cpf === 'valid' || fieldStatus.cpf === 'exists'} // Bloqueia edição se veio da API
                style={inputStyle}
                className={`form-control w-full border rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary ${fieldStatus.cpf !== 'idle' ? 'bg-gray-100' : 'border-gray-300'}`}
                required
              />
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
            <div className="md:col-span-6">
              <label htmlFor="email" className="block text-gray-700 font-semibold mb-1 text-sm">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                name="email"
                id="email"
                value={formData.email}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="phone" className="block text-gray-700 font-semibold mb-1 text-sm">
                Telefone <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="phone"
                id="phone"
                value={formData.phone}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
                placeholder="(00) 0000-0000"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="cell" className="block text-gray-700 font-semibold mb-1 text-sm">
                Celular <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="cell"
                id="cell"
                value={formData.cell}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
                placeholder="(00) 00000-0000"
              />
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
            <div className="md:col-span-3">
              <label htmlFor="cep" className="block text-gray-700 font-semibold mb-1 text-sm">
                Cep <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="cep"
                id="cep"
                value={formData.cep}
                onChange={handleChange}
                onBlur={handleCepBlur}
                style={inputStyle}
                className={`form-control w-full border rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary ${fieldStatus.cep === 'found' ? 'border-green-500 bg-green-50' : 'border-gray-300'}`}
                required
                placeholder="00000-000"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="district" className="block text-gray-700 font-semibold mb-1 text-sm">
                Bairro <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="district"
                id="district"
                value={formData.district}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="city" className="block text-gray-700 font-semibold mb-1 text-sm">
                Cidade <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="city"
                id="city"
                value={formData.city}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="state" className="block text-gray-700 font-semibold mb-1 text-sm">
                Estado <span className="text-red-500">*</span>
              </label>
              <select
                name="state"
                id="state"
                value={formData.state}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              >
                <option value="" style={inputStyle}>Selecione um estado</option>
                {STATES.map(uf => (
                  <option key={uf} value={uf} style={inputStyle}>{uf}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 4 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
            <div className="md:col-span-9">
              <label htmlFor="street" className="block text-gray-700 font-semibold mb-1 text-sm">
                Endereço <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="street"
                id="street"
                value={formData.street}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="number" className="block text-gray-700 font-semibold mb-1 text-sm">
                Numero
              </label>
              <input
                type="text"
                name="number"
                id="number"
                value={formData.number}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
            </div>
          </div>

          {/* Row 5 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
            <div className="md:col-span-5">
              <label htmlFor="complement" className="block text-gray-700 font-semibold mb-1 text-sm">
                Complemento
              </label>
              <input
                type="text"
                name="complement"
                id="complement"
                value={formData.complement}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
            </div>
            <div className="md:col-span-4">
              <label htmlFor="typeChip" className="block text-gray-700 font-semibold mb-1 text-sm">
                Tipo de Chip
              </label>
              <select
                name="typeChip"
                id="typeChip"
                value={formData.typeChip}
                onChange={(e) => handleChipTypeChange(e.target.value as 'fisico' | 'eSim')}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
              >
                <option value="fisico" style={inputStyle}>Físico</option>
                <option value="eSim" style={inputStyle}>e-SIM</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="coupon" className="block text-gray-700 font-semibold mb-1 text-sm">
                Cupom
              </label>
              <input
                type="text"
                name="coupon"
                id="coupon"
                value={formData.coupon}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
              />
            </div>
          </div>

          {/* Row 6 */}
          <div className="grid grid-cols-1 gap-4 mb-6">
            <div>
              <label htmlFor="plan_id" className="block text-gray-700 font-semibold mb-1 text-sm">
                Escolha seu beneficio por estar associado
              </label>
              <select
                name="plan_id"
                id="plan_id"
                value={formData.plan_id}
                onChange={handleChange}
                style={inputStyle}
                className="form-control w-full border border-gray-300 rounded px-3 py-2 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-theme-primary"
                required
              >
                <option value="" style={inputStyle}>Selecione um plano...</option>
                {/* VIVO */}
                <optgroup label="VIVO" style={inputStyle}>
                  {PLANS.VIVO.map(plan => (
                     <option key={plan.id} value={plan.id} style={inputStyle}>{plan.label}</option>
                  ))}
                </optgroup>
                {/* TIM */}
                <optgroup label="TIM" style={inputStyle}>
                  {PLANS.TIM.map(plan => (
                     <option key={plan.id} value={plan.id} style={inputStyle}>{plan.label}</option>
                  ))}
                </optgroup>
                {/* CLARO */}
                <optgroup label="CLARO" style={inputStyle}>
                  {PLANS.CLARO.map(plan => (
                     <option key={plan.id} value={plan.id} style={inputStyle}>{plan.label}</option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Row 7 */}
          <div className="grid grid-cols-1 gap-4 mb-6">
            <div>
              <span className="block text-gray-700 font-semibold mb-2 text-sm">Escolha a forma de envio</span>
              
              {formData.typeChip === 'fisico' && (
                <>
                  <div className="flex items-center mb-2">
                    <input
                      type="radio"
                      name="typeFrete"
                      id="frete_carta"
                      value="Carta"
                      checked={formData.typeFrete === 'Carta'}
                      onChange={() => setFormData(prev => ({ ...prev, typeFrete: 'Carta' }))}
                      className="h-4 w-4 text-theme-primary focus:ring-theme-primary border-gray-300"
                    />
                    <label htmlFor="frete_carta" className="ml-2 block text-sm text-gray-700 cursor-pointer">
                      Enviar via Carta Registrada
                    </label>
                  </div>
                  <div className="flex items-center">
                    <input
                      type="radio"
                      name="typeFrete"
                      id="frete_sem"
                      value="semFrete"
                      checked={formData.typeFrete === 'semFrete'}
                      onChange={() => setFormData(prev => ({ ...prev, typeFrete: 'semFrete' }))}
                      className="h-4 w-4 text-theme-primary focus:ring-theme-primary border-gray-300"
                    />
                    <label htmlFor="frete_sem" className="ml-2 block text-sm text-gray-700 cursor-pointer">
                      Retirar na Associação ou com um Associado
                    </label>
                  </div>
                </>
              )}

              {formData.typeChip === 'eSim' && (
                <div className="flex items-center">
                  <input
                    type="radio"
                    name="typeFrete"
                    id="frete_esim"
                    value="eSim"
                    checked={formData.typeFrete === 'eSim'}
                    readOnly
                    className="h-4 w-4 text-theme-primary focus:ring-theme-primary border-gray-300"
                  />
                  <label htmlFor="frete_esim" className="ml-2 block text-sm text-gray-700">
                    Sem a necessidade de envio (e-SIM)
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-start pt-4 mt-4 border-t border-gray-200">
            <a 
              href="https://federalassociados.com.br" 
              className="btn bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded transition-colors mr-2 text-sm"
            >
              Voltar
            </a>
            <button 
              type="submit" 
              disabled={status.loading || fieldStatus.cpf === 'exists'}
              className={`btn bg-theme-primary hover:bg-blue-600 text-white font-bold py-2 px-4 rounded transition-colors text-sm flex items-center ${(status.loading || fieldStatus.cpf === 'exists') ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              Salvar
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
