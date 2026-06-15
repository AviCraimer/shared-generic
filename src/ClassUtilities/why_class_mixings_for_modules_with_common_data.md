
Avi's Summary: This was a working essay I wrote to untangle the code design challenges I was having. After writing this I realized that the best solution was a type-safe class mixin and class composition approach which I've now written in this folder.

I want to discribe a code design challenge I've run into and look at typical solutions as well as a new idea for comparison.

To bein with, let's consider the usual way in TypeScript you might approach writing code for a mutable data structure with some associated methods. We'll use the example of a directed graph.

```typescript
type EdgeList = [string, string][];
type VertexSet = Set<string>;

type GraphData = {
    vertices: VertexSet;
    edges: EdgeList;
};

class Graph implements GraphData {
    vertices: VertexSet = new Set();
    edges: EdgeList = [];
    addEdge(src: string, trg: string) {
        this.edges.push([src, trg]);
        this.vertices.add(src);
        this.vertices.add(trg);
        return this;
    }
    addVertex(id: string) {
        this.vertices.add(id);
        return this;
    }
    // ... other methods
}
```

This has the virtue that you can chain method calls with the familiar dot syntax.

```typescript
const g = new Graph().addEdge("v1","v2").addEdge("v1","v3")
```

In a single line we construct and empty graph, and add two edges. We don't have to name or mention the constructed graph inside the chain it is automatically returned by each method.

A contrasting approach is to use basic functions to manipulate a data object directly.

```typescript
const mkGraph = () : GraphData => {
    return {
        vertices: new Set(),
        edges: []
    }
}

const addEdge = (graph: GraphData, src: string, trg: string ) => {
        graph.edges.push([src, trg]);
        graph.vertices.add(src);
        graph.vertices.add(trg);
        return graph;
}

const addVertex = (graph: GraphData, id: string) => {
   graph.vertices.add(id);
   return graph;
};
```

Of course, if we wanted we could make graph an immutable data structure, and then this would be pure functional programming style. But I'm going to keep the mutability just to make it clear that these a distinct code design choices for the same runtime operations rather than an entirely differenet run time approach. If there are trade-offs, they are in the territory of developer experience, and code maintainability rather than code safety or performance.

The most noticiable problem with the basic function appraoch is that you can't use chaining, since the return value is just the data (no methods). The same operations performed with chaining above looks like this:

```typescript
const g2 = addEdge(addEdge(mkGraph(), "v1", "v2"), "v1", "v3");
```

This code is much more difficult for a developer to write and it is also more difficult to read and understand. This seems like a clear win for the methods approach.

What makes chaining magic work are really two things. The first is something called "dispatch" which means that when you call a method on an object x, x itself is available inside that method through the `this` keyword. The second thing is that the GraphData fields (where the actual graph is stored) is bundled together in a signle object with all the methods that manipulate that data. Together dispatch on `this` and method-data bundling are what making chaining to work.

There is an old debate between OOP and functional programming about whether it is a good idea to keep data separate from functions or bundle them together (as classes do). This argument often gets mixed up in debates about the pros and cons of  immutable data structures + pure functions.

However, the chaining issue is an independant problem for the functional approach. However, there is a standard solution: currying.

```typescript
const GraphI = (graph: GraphData) => ({
    addEdge(src: string, trg: string) {
        graph.edges.push([src, trg]);
        graph.vertices.add(src);
        graph.vertices.add(trg);
        return this;
    },
    addVertex(id: string) {
        graph.vertices.add(id);
        return this;
    },
});

const g3 = GraphI(mkGraph()).addEdge("v1", "v2").addEdge("v1", "v3");
```

We remove the explicit `graph` argument from the functions, and instead pass it in once to form an interface object for that data. We still have a clean separate between data structures and the functions that manipulate the data since, unlike in the class definition, the object returned by the `GraphI` function doesn't have `vertexSet` or `edgeList` as properties. Once the interface is initialized by passing in the GraphData argument, the data itself is hidden and may only be manipulated via the defined methods.

## The Actual Code Design Problem

Ok, all this was stage setting for being able to talk about the actual code-design problem I've been trying to solve.

I've been writing a knowledge graph library which has a key mutable data structure called KGraph. I won't go into the details of this structure, but we can illustrate everyhing using our simpler GraphData type.

The problem is this. Suppose there are a lot of differnt operations we want our library to support on GraphData. We start out putting all of these into a class or functional interface as demonstrated above. However, at some point, we realize that we've got 600+ lines of code in a single file, and we want to re-factor this for maintainability. In addition, we know that different users of the library might only need some categories of functionality. It would be ideal if we could have a variety of different modules that perform sets of inter-related operations on GraphData.

Now let's look at the class-based solutions.

For the class based solution, you define a core-API that lives in the main `Graph` class. Then for various extensions to the API, you can either use subclasses or wrapper classes.  A subclass `GraphA` inherits the methods of Graph, and adds its own methods (we'll call these A-methods).

```typescript
class GraphA extends Graph {
    constructor(graph: Graph = new Graph()) {
        super()
    }

    methodA () {
        "Special A functionalilty "
        return this
    }
}

const g4 = new GraphA().addEdge("v1", "v2").methodA().addEdge("v1", "v3")
```

The trouble with using a subclass in this way, is that it only works perfectly for chaining if you start out by constructing the graph as a GraphA. But what if you initially construct a basic Graph, then chain some methods, and then you need to call an A-method? You can't call it direclty on the Graph because it doesn't have the A-methods. So you need to break chaining order to constust a GraphA from your basic Graph. It looks like this:

```typescript
const g5 = new GraphA(new Graph().addEdge("v1", "v2")).methodA().addEdge("v1", "v3")
```

Now this might not seem too bad, and some developers might even argue that it would be more readable to break this into two lines, where you first construct you Graph, and then construct your GraphA. You could also add a method to GraphA to allow converting back to the base Graph type if this were needed.

However, I would argue that there is still extra cognitive load involved in having to think about whether the instance is a GraphA or a Graph. This problem gets worse was you add more modules. Suppose we avoid inheritance hell, but not allowing sub-sub-classes. Intead, we only have shallow-inheritance where every Graph modules is a direct subclass of Graph. Further we establish a convention that every Graph module takes a single `graph: Graph` argument in the constructor. Now we can define as many modules as we like, ModuleB, ModuleC, etc.

However, when it comes to performing operations, we still break fluid chaining every time we need to alternate between a calling a method in two different modules.

```typescript
const g6 = new GraphB(new GraphA().addEdge("v1", "v2").methodA()).methodB().addEdge("v1", "v3");
```

Where we have the added confusion we must read this code both from left-to-right (chaining order) and from right-to-left (function application order). This akwardness results from the fact that we must chain on a GraphA instance until after we've called `.methodA` and then we need to convert the instance to a GraphB instance in order to call `.methodB`. Again, we could do this on multiple lines of code, which might help with the readabiltiy issue, but it would still require the unnessary cognitive cost of juggling between modules.

You might ask, why do I say this is "unnessary" cognitive cost. Perhaps it is necessary if we want to keep our code cleanly modular. We'll that, my dear reader, is exactly code design problem I wish to probe here. Is there a way to avoid this.


### Fuller Specification of the Code Design Problem
1. We are considering a single data structure (in our example GraphData)

2. We have many methods to manipulate this data structure which we wish to divine into separate modules for code maintainability.

3. We like chaining syntax for its ease of use and ease of readability so ideally, we'd want to avoid breaking chaining when switching between modules.

4. We also want to avoid burdening the caller with the cognitive cost of constantly tracking distinct modules which work on the same data structure. It is acceptable to do some initial configuration to select which modules will be used, but it should after that the distinction between different modules should be transparent in use.

5. We want the module system to be easily extendable so adding new modules should not require code changes to existing modules.

6. We want good static type inference in TypeScript.


## Wrapper Classes

The other common solution is wrapping.

```typescript
class GraphWrapperA {
    graph: Graph
    constructor(graph: Graph = new Graph()) {
        this.graph = graph
    }

    methodA () {
        return this
    }
}
```

However, this suffers from similar problems to the subclass approach. In fact it is marginally worse.

If I start with `new GraphWrapperA().methodA()` and then I wish to call `.addEdge`, I can chain with `new GraphWrapperA().methodA().graph.addEdge("v1", "v2")`. However, if I wanted to call methodA again after addEdge, I need to break the chain.

```typescript
new GraphWrapperA(new GraphWrapperA().methodA().graph.addEdge("v1", "v2")).methodA()
```

This is already ugly, and it doesn't even invovle a second wrapper module.



## Functional Modules

Early, we described how we can use currying to gain the benefits of chaining while also separating functions from data by using currying. We called these functional interfaces. Now I'll call them functional modules. Suppose we have three such modules:

```typescript
const ModuleCore = (graph: GraphData) => {
    return {
        addEdge(src: string, trg: string) {
            graph.edges.push([src, trg]);
            graph.vertices.add(src);
            graph.vertices.add(trg);
            return this;
        },
        addVertex(id: string) {
            graph.vertices.add(id);
            return this;
        },
    };
};

const ModuleA = (graph: GraphData) => {
    return {
        methodA() {
            return this;
        },
    };
};


const ModuleB = (graph: GraphData) => {
    return {
        methodB() {
            return this;
        },
    };
};
```

Now, the problem becomes this. If these modules are all separete, we cannot chain between them. If we are mutating a common GraphData object, we can alternate between them imperitively.

```typescript

const gData = mkGraph()
const gDataCore = ModuleCore(gData)
const gA = ModuleA(gData);
const gB = ModuleB(gData);

gDataCore.addEdge("v1","v2");
gA.methodA();
gB.methodB();
```
This isn't terrible, but note a few things where are sub-optimal. First, we still have to remember which methods are inside which modules. In this toy example, that is easy, but in a real-world case with complex modules it is non-trivial. Second, we have extra intialization steps for each module, as well as extra names, and if we are bringing these modules into different files inside our application, extra imports.

Finally, we still don't have fluid chaining across the module boundaries. We must break onto a new line everytime we alternate between distinct modules.

## Composed Functional Modules

So the solution is to be able to compose modules. Ideally we can compose once and then happly chain thereafter without ever thinking about library module boundaries again on the application code side of things.

This is actually easy to do from a runtime code perspective since all the modules take the same `GraphData` argument. We can just write a higher-order function that takes a bunch of modules and returns a module that returns an object that combines the methods.

The tricky part of this strategy is getting the type inference to work. First, we need to define our `composeModules` function, which should return a function from `GraphData` to the intersection of the return types of our list of modules.

```typescript
type UnionToIntersection<U> = (U extends any ? (x: U) => void : never) extends (x: infer I) => void ? I : never;

const composeModulesFlat =
    <T, M0, Fns extends readonly ((data: T) => any)[]>(first: (data: T) => M0, ...rest: Fns): ((data: T) => M0 & UnionToIntersection<ReturnType<Fns[number]>>) =>
    (data: T) =>
        Object.assign({}, first(data), ...rest.map((fn) => fn(data)));
```

The types are bit arcane here, but the nice thing is that it works! Once it is written, you never have to think about it.

```typescript
const GraphMethods = composeModulesFlat(ModuleCore, ModuleA, ModuleB);
```

The infered type is:
```typescript
const GraphMethods: (data: GraphData) => {
    addEdge(src: string, trg: string): ...;
    addVertex(id: string): ...;
} & {
    methodA(): ...;
} & {
    methodB(): ...;
}
```

This looks pretty good. However, what is going on with the three dots? That is an abrreviation for a recursive reference which cannot be printed in full. However, it leaves open the question of which object type is being recursively refered to. We can test it by calling.

```typescript
const g8 = GraphMethods(mkGraph()).methodA()
```

And checking the infered type of `g8`. Unfortunately, we get:

```typescript
{
    methodA(): ...;
}
```

Which tells us that TypeScript is using the type of the object literal at the site of definition rather than at the call site. In my mind this is incorrect inference since JavaScript defaults to dispatching to the object a method is called on, **not** the object the method it is defined on. However, we can overcome this with some modest changes to how we define our functional modules.

```typescript
const ModuleCore = (graph: GraphData) => {
    return {
        addEdge<This>(this: This, src: string, trg: string) {
            graph.edges.push([src, trg]);
            graph.vertices.add(src);
            graph.vertices.add(trg);
            return this;
        },
        addVertex<This>(this: This, id: string) {
            graph.vertices.add(id);
            return this;
        },
    };
};

const ModuleA = (graph: GraphData) => {
    return {
        methodA<This>(this: This) {
            return this;
        },
    };
};

const ModuleB = (graph: GraphData) => {
    return {
        methodB<This>(this: This) {
            return this;
        },
    };
};
```

Here, we've added a generic type parameter  <This> to every method, and we explicitly annoate the `this` keyword's type to be `This`. This is enough to get TypeScript to infer the type of `this` based on the call site since generic parameters are infered from the calling context.

If we check the type infered from the method return with these new definitions we can confirm that they return:

```typescript
const g8_: {
    addEdge<This>(this: This, src: string, trg: string): This;
    addVertex<This>(this: This, id: string): This;
} & {
    methodA<This>(this: This): This;
} & {
    methodB<This>(this: This): This;
}
```

We can now chain freely across all the composed modules.

```typescript
const g9 = GraphMethods(mkGraph()).addEdge("v1","v2").methodA().methodB().addVertex("v1");
```

This means when using the library in our app, we can initialize once to select which modules we need/want. Then we can freely use all the methods in all the modules with unbroken chain syntax. The only constraint is that we can't repeat method names across modules (if we do, modules composed later will overwrite those methods of modules composed earlier). We could add a gaurd for this in composeModules to throw an error for re-used method names.



## Class Mixins

After writing the above essay, I was pointed to the Typescript Manual page on [class mixins](https://www.typescriptlang.org/docs/handbook/mixins.html) which gave me the solution I had been looking for.I came up with two different approaches for class composition. One, which I called `mixinClasses` is strictly additive on top of a base class (order invariant). The other, which is more general but has more complex type signatures and error messages, I called `composeClasses`.


### New Thought on Compose Classes vs Mixin

To think more about: It might make sense to use nested mixinClasses calls rather than composeClasses.
    - The type safety on composeClasses seems limited by the fact that you can't get the full method type on the constraint .
    - This will limit the ability to use methods of prior classes in the method definitions of later classes.
