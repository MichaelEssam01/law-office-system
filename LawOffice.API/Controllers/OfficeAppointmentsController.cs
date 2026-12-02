using System.Security.Claims;
using LawOffice.Application.DTOs.Dashboard;
using LawOffice.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LawOffice.API.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class OfficeAppointmentsController : ControllerBase
{
    private readonly IOfficeAppointmentService _service;

    public OfficeAppointmentsController(IOfficeAppointmentService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<OfficeAppointmentDto>>> GetAll([FromQuery] bool upcomingOnly = false)
    {
        return Ok(await _service.GetAllAsync(upcomingOnly));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<OfficeAppointmentDto>> GetById(Guid id)
    {
        var item = await _service.GetByIdAsync(id);
        if (item == null) return NotFound();
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<OfficeAppointmentDto>> Create([FromBody] CreateOfficeAppointmentDto dto)
    {
        var userIdString = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        Guid.TryParse(userIdString, out var userId);

        var created = await _service.CreateAsync(dto, userId);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<OfficeAppointmentDto>> Update(Guid id, [FromBody] UpdateOfficeAppointmentDto dto)
    {
        var updated = await _service.UpdateAsync(id, dto);
        if (updated == null) return NotFound();
        return Ok(updated);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var deleted = await _service.DeleteAsync(id);
        if (!deleted) return NotFound();
        return NoContent();
    }
}
