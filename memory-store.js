// The roadmap's student-specific Geniffy API is not exposed by the Geniffy
// personal-memory tools available to this build. This adapter keeps the demo
// loop private to the browser profile and can be replaced by a real service.
export class StudentMemoryStore {
  constructor(state) {
    this.state = state;
    this.state.memorySpaces ||= {};
  }

  spaceFor(studentId) {
    this.state.memorySpaces[studentId] ||= { active: [], mastered: [] };
    return this.state.memorySpaces[studentId];
  }

  list(studentId) {
    const space = this.spaceFor(studentId);
    return { active: [...space.active], mastered: [...space.mastered] };
  }

  activeFor(studentId, questionId) {
    return this.spaceFor(studentId).active.find(item => item.questionId === questionId) || null;
  }

  recordMistake(studentId, question, selectedAnswer, reasoning) {
    const space = this.spaceFor(studentId);
    let memory = space.active.find(item => item.questionId === question.id);
    if (!memory) {
      memory = space.mastered.find(item => item.questionId === question.id);
      if (memory) {
        space.mastered = space.mastered.filter(item => item.questionId !== question.id);
        delete memory.masteredAt;
        space.active.push(memory);
      }
    }
    if (!memory) {
      memory = {
        id: `${studentId}:${question.id}`,
        questionId: question.id,
        topic: question.topic,
        prompt: question.prompt,
        correctAnswer: question.options[question.answer],
        createdAt: new Date().toISOString(),
        reviews: 0,
        correctStreak: 0,
      };
      space.active.push(memory);
    }
    memory.lastAnswer = selectedAnswer;
    memory.reasoning = reasoning || 'Student is not sure yet.';
    memory.lastSeenAt = new Date().toISOString();
    memory.correctStreak = 0;
    return memory;
  }

  recordCorrect(studentId, questionId) {
    const space = this.spaceFor(studentId);
    const memory = space.active.find(item => item.questionId === questionId);
    if (!memory) return null;
    memory.reviews += 1;
    memory.correctStreak += 1;
    memory.lastSeenAt = new Date().toISOString();
    if (memory.correctStreak < 2) return { memory, mastered: false };
    space.active = space.active.filter(item => item.id !== memory.id);
    space.mastered.unshift({ ...memory, masteredAt: new Date().toISOString() });
    return { memory, mastered: true };
  }

  correct(studentId, memoryId, reasoning) {
    const space = this.spaceFor(studentId);
    const memory = space.active.find(item => item.id === memoryId)
      || space.mastered.find(item => item.id === memoryId);
    if (!memory) return false;
    memory.reasoning = reasoning.trim() || 'No explanation recorded yet.';
    memory.updatedAt = new Date().toISOString();
    return true;
  }

  forget(studentId, memoryId) {
    const space = this.spaceFor(studentId);
    const before = space.active.length + space.mastered.length;
    space.active = space.active.filter(item => item.id !== memoryId);
    space.mastered = space.mastered.filter(item => item.id !== memoryId);
    return before !== space.active.length + space.mastered.length;
  }
}
