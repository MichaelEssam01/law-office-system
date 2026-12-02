using LawOffice.Application.DTOs.Dashboard;
using LawOffice.Application.Interfaces.Repositories;
using LawOffice.Application.Interfaces.Services;
using LawOffice.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LawOffice.Application.Services;

public class OfficeAppointmentService : IOfficeAppointmentService
{
    private readonly IUnitOfWork _unitOfWork;

    public OfficeAppointmentService(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<List<OfficeAppointmentDto>> GetAllAsync(bool upcomingOnly = false)
    {
        var query = _unitOfWork.Repository<OfficeAppointment>().Query()
            .AsNoTracking()
            .Include(a => a.AssistantLawyer)
            .AsQueryable();

        if (upcomingOnly)
        {
            var startOfToday = DateTime.UtcNow.Date;
            query = query.Where(a => a.ScheduledAt >= startOfToday);
        }

        return await query
            .OrderBy(a => a.ScheduledAt)
            .Select(a => new OfficeAppointmentDto
            {
                Id = a.Id,
                ScheduledAt = a.ScheduledAt,
                PersonName = a.PersonName,
                Location = a.Location,
                Subject = a.Subject,
                AssistantLawyerId = a.AssistantLawyerId,
                AssistantLawyerName = a.AssistantLawyer != null ? a.AssistantLawyer.FullName : null
            })
            .ToListAsync();
    }

    public async Task<OfficeAppointmentDto?> GetByIdAsync(Guid id)
    {
        return await _unitOfWork.Repository<OfficeAppointment>().Query()
            .AsNoTracking()
            .Include(a => a.AssistantLawyer)
            .Where(a => a.Id == id)
            .Select(a => new OfficeAppointmentDto
            {
                Id = a.Id,
                ScheduledAt = a.ScheduledAt,
                PersonName = a.PersonName,
                Location = a.Location,
                Subject = a.Subject,
                AssistantLawyerId = a.AssistantLawyerId,
                AssistantLawyerName = a.AssistantLawyer != null ? a.AssistantLawyer.FullName : null
            })
            .FirstOrDefaultAsync();
    }

    public async Task<OfficeAppointmentDto> CreateAsync(CreateOfficeAppointmentDto dto, Guid createdBy)
    {
        var entity = new OfficeAppointment
        {
            ScheduledAt = dto.ScheduledAt,
            PersonName = dto.PersonName,
            Location = dto.Location,
            Subject = dto.Subject,
            AssistantLawyerId = dto.AssistantLawyerId,
            CreatedBy = createdBy
        };

        await _unitOfWork.Repository<OfficeAppointment>().AddAsync(entity);
        await _unitOfWork.CompleteAsync();

        return (await GetByIdAsync(entity.Id))!;
    }

    public async Task<OfficeAppointmentDto?> UpdateAsync(Guid id, UpdateOfficeAppointmentDto dto)
    {
        var entity = await _unitOfWork.Repository<OfficeAppointment>().GetByIdAsync(id);
        if (entity == null) return null;

        entity.ScheduledAt = dto.ScheduledAt;
        entity.PersonName = dto.PersonName;
        entity.Location = dto.Location;
        entity.Subject = dto.Subject;
        entity.AssistantLawyerId = dto.AssistantLawyerId;
        entity.UpdatedAt = DateTime.UtcNow;

        _unitOfWork.Repository<OfficeAppointment>().Update(entity);
        await _unitOfWork.CompleteAsync();

        return await GetByIdAsync(entity.Id);
    }

    public async Task<bool> DeleteAsync(Guid id)
    {
        var entity = await _unitOfWork.Repository<OfficeAppointment>().GetByIdAsync(id);
        if (entity == null) return false;

        _unitOfWork.Repository<OfficeAppointment>().Delete(entity);
        await _unitOfWork.CompleteAsync();
        return true;
    }
}
