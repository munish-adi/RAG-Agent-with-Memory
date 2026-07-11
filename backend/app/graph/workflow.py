from langgraph.graph import StateGraph, END
from app.graph.state import AgentState
from app.graph.nodes.retriever import retriever_node
from app.graph.nodes.generator import generator_node
from app.graph.nodes.scorer import scorer_node

# 1. Initialize the State Graph
workflow = StateGraph(AgentState)

# 2. Add Nodes to the Graph
workflow.add_node("retriever", retriever_node)
workflow.add_node("generator", generator_node)
workflow.add_node("scorer", scorer_node)

# 3. Define the Edges (routing)
workflow.set_entry_point("retriever")
workflow.add_edge("retriever", "generator")
workflow.add_edge("generator", "scorer")
workflow.add_edge("scorer", END)

# 4. Compile the Workflow
compiled_graph = workflow.compile()
