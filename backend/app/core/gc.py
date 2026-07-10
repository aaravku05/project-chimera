"""
Context Garbage Collector
=========================
Prunes old reasoning traces, evicts cold working-memory nodes,
and compacts the active context string to stay within token and
RAM budgets on constrained hardware.
"""
