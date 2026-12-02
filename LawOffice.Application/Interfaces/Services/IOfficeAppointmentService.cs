using LawOffice.Application.DTOs.Dashboard;

namespace LawOffice.Application.Interfaces.Services;

public interface IOfficeAppointmentService
{
    Task<List<OfficeAppointmentDto>> GetAllAsync(bool upcomingOnly = false);
    Task<OfficeAppointmentDto?> GetByIdAsync(Guid id);
    Task<OfficeAppointmentDto> CreateAsync(CreateOfficeAppointmentDto dto, Guid createdBy);
    Task<OfficeAppointmentDto?> UpdateAsync(Guid id, UpdateOfficeAppointmentDto dto);
    Task<bool> DeleteAsync(Guid id);
}
